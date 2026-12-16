'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Check,
    ExternalLink,
    Loader2,
    Plus,
    RotateCcw,
    Search,
    Trash2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import {
    platformDangerButton,
    platformErrorText,
    platformField,
    platformFieldLabel,
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { SkillTagChips } from '@/components/skill-tag-chips';
import { Link, useRouter } from '@/i18n/routing';
import {
    CompetitionHostingApiError,
    LIBRARY_IMPORT_LIMIT,
    getLibraryImports,
    importLibraryProblem,
    removeLibraryImport,
    searchLibraryProblems,
    type CompetitionHostingPage,
    type LibraryImport,
    type LibraryProblem,
} from '@/lib/competition-hosting';
import { cn } from '@/lib/utils';
import { isolated, textDirection } from '@/lib/text-direction';

/** A page of the library; the last one stays on screen while the next is on its way. */
type Results = {
    status: 'loading' | 'ready' | 'error';
    found: CompetitionHostingPage<LibraryProblem> | null;
};

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];

/**
 * A button that cannot be used right now but keeps the keyboard's place: a button that
 * turns `disabled` while it has the focus drops the focus in some browsers.
 */
const softDisabled = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

/** Why the server refused an import, as a key of `competitionHosting.library.errors`. */
function importErrorKey(caught: unknown): string {
    if (!(caught instanceof CompetitionHostingApiError)) return 'import';
    if (caught.code === 'LIBRARY_IMPORT_NOT_ALLOWED') return 'notAllowed';
    if (caught.code === 'LIBRARY_IMPORT_DUPLICATE') return 'duplicate';
    if (caught.code === 'LIBRARY_IMPORT_LIMIT') return 'limit';
    return caught.status === 404 ? 'notFound' : 'import';
}

function formatImportedAt(value: string, locale: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Europe/Bucharest',
    }).format(date);
}

/**
 * Public practice problems in a hosted round (task R-10): what the round has imported,
 * and, while importing is allowed, a search of the library with an import per problem.
 * An import is a copy; the library problem stays as it is.
 */
export function LibraryImports({
    competitionId,
    canImport,
    initialImports,
}: {
    competitionId: number;
    /** Private, approved and not started; otherwise the imports are only listed. */
    canImport: boolean;
    /** What the round has imported; null when that could not be loaded. */
    initialImports: LibraryImport[] | null;
}) {
    const t = useTranslations('competitionHosting');
    const locale = useLocale();
    const pageDirection = useDirection();
    const router = useRouter();
    const searchId = useId();
    const [imports, setImports] = useState(initialImports);
    const [importsLoading, setImportsLoading] = useState(false);
    const [query, setQuery] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [results, setResults] = useState<Results>({ status: 'loading', found: null });
    const [importingId, setImportingId] = useState<number | null>(null);
    const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);
    /** The import the dialog asks about; kept while the dialog closes. */
    const [removing, setRemoving] = useState<LibraryImport | null>(null);
    const [removeOpen, setRemoveOpen] = useState(false);
    const [removePending, setRemovePending] = useState(false);
    const [removeError, setRemoveError] = useState<string | null>(null);
    const [removedCount, setRemovedCount] = useState(0);
    const importedTitleRef = useRef<HTMLHeadingElement>(null);
    const latestSearch = useRef(0);

    useEffect(() => {
        if (!canImport) return;
        const request = ++latestSearch.current;
        // The list and its paging stay in place, so nothing jumps and the keyboard keeps
        // its button while the next page loads.
        setResults((current) => ({ status: 'loading', found: current.found }));
        searchLibraryProblems(competitionId, { search, page })
            .then((found) => {
                if (request === latestSearch.current) setResults({ status: 'ready', found });
            })
            .catch((caught: unknown) => {
                if (request !== latestSearch.current) return;
                console.error('[Competition hosting] The library search failed:', caught);
                setResults({ status: 'error', found: null });
            });
        return () => {
            latestSearch.current += 1;
        };
    }, [attempt, canImport, competitionId, page, search]);

    // The row a removed import came from is gone, so the keyboard continues at the list's
    // title. The timer lets the closing dialog give up the focus first.
    useEffect(() => {
        if (removedCount === 0) return;
        const timer = setTimeout(() => importedTitleRef.current?.focus(), 0);
        return () => clearTimeout(timer);
    }, [removedCount]);

    const reloadImports = useCallback(async () => {
        setImportsLoading(true);
        try {
            setImports(await getLibraryImports(competitionId));
        } catch (caught) {
            console.error('[Competition hosting] Loading the imports failed:', caught);
        } finally {
            setImportsLoading(false);
        }
    }, [competitionId]);

    const markImported = (sourceProblemId: number, imported: boolean) =>
        setResults((current) =>
            current.found === null
                ? current
                : {
                      ...current,
                      found: {
                          ...current.found,
                          content: current.found.content.map((problem) =>
                              problem.id === sourceProblemId ? { ...problem, imported } : problem,
                          ),
                      },
                  },
        );

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setRowError(null);
        setPage(0);
        setSearch(query.trim());
        // The same words again still ask the server again.
        setAttempt((count) => count + 1);
    };

    const importProblem = async (problem: LibraryProblem) => {
        if (importingId !== null) return;
        setImportingId(problem.id);
        setRowError(null);
        try {
            const created = await importLibraryProblem(competitionId, problem.id);
            setImports((current) => [
                ...(current ?? []).filter((entry) => entry.problemId !== created.problemId),
                created,
            ]);
            markImported(problem.id, true);
            toast.success(t('library.toasts.imported'));
            router.refresh();
        } catch (caught) {
            console.error('[Competition hosting] The import failed:', caught);
            const key = importErrorKey(caught);
            if (key === 'duplicate') {
                markImported(problem.id, true);
                void reloadImports();
            }
            // The round changed under this page: read its permissions again.
            if (key === 'notAllowed') router.refresh();
            setRowError({
                id: problem.id,
                text: t(`library.errors.${key}`, { limit: LIBRARY_IMPORT_LIMIT }),
            });
        } finally {
            setImportingId(null);
        }
    };

    const removeImport = async () => {
        if (!removing) return;
        const target = removing;
        setRemovePending(true);
        setRemoveError(null);
        try {
            await removeLibraryImport(competitionId, target.problemId);
        } catch (caught) {
            const status = caught instanceof CompetitionHostingApiError ? caught.status : 0;
            // Already gone is what the organizer asked for; anything else is a failure.
            if (status !== 404) {
                console.error('[Competition hosting] Removing the import failed:', caught);
                if (status === 409) router.refresh();
                setRemoveError(
                    t(status === 409 ? 'library.errors.removeNotAllowed' : 'library.errors.remove'),
                );
                setRemovePending(false);
                return;
            }
        }
        setImports((current) =>
            (current ?? []).filter((entry) => entry.problemId !== target.problemId),
        );
        markImported(target.sourceProblemId, false);
        setRemovePending(false);
        setRemoveOpen(false);
        setRemovedCount((count) => count + 1);
        toast.success(t('library.toasts.removed'));
        router.refresh();
    };

    const importedCount = imports?.length ?? 0;
    const limitReached = importedCount >= LIBRARY_IMPORT_LIMIT;
    const found = results.found;
    const totalPages = found ? Math.max(1, found.page.totalPages) : 1;

    // A round that cannot import and has no imports has nothing to list here.
    if (!canImport && imports !== null && imports.length === 0) return null;

    return (
        <div className="space-y-8">
            <section aria-labelledby={`${searchId}-imported`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--platform-line-strong)] pb-3">
                    <h3
                        id={`${searchId}-imported`}
                        ref={importedTitleRef}
                        tabIndex={-1}
                        className="text-lg font-bold text-[var(--platform-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                    >
                        {t('library.imported.title')}
                    </h3>
                    {imports ? (
                        <p className="font-mono text-sm font-semibold tabular-nums text-[var(--platform-ink-muted)]">
                            {t('library.imported.count', {
                                count: importedCount,
                                limit: LIBRARY_IMPORT_LIMIT,
                            })}
                        </p>
                    ) : null}
                </div>
                {imports === null ? (
                    <div role="alert" className="space-y-3 py-4">
                        <p className={platformErrorText}>{t('library.imported.loadError')}</p>
                        <button
                            type="button"
                            onClick={() => void reloadImports()}
                            disabled={importsLoading}
                            className={platformSecondaryButton}
                        >
                            {importsLoading ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            )}
                            {t('library.retry')}
                        </button>
                    </div>
                ) : imports.length === 0 ? (
                    <p className="py-4 text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('library.imported.empty')}
                    </p>
                ) : (
                    <ul>
                        {imports.map((entry) => {
                            const importedAt = formatImportedAt(entry.importedAt, locale);
                            return (
                                <li
                                    key={entry.problemId}
                                    className="flex flex-col gap-3 border-b border-[var(--platform-line)] py-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0">
                                        <p
                                            dir={textDirection(entry.title, pageDirection)}
                                            className="break-words font-bold text-[var(--platform-ink)]"
                                        >
                                            {entry.title}
                                        </p>
                                        {importedAt ? (
                                            <p className="mt-1 text-xs text-[var(--platform-ink-muted)]">
                                                {t('library.imported.importedAt', {
                                                    date: importedAt,
                                                })}
                                            </p>
                                        ) : null}
                                    </div>
                                    {canImport ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRemoveError(null);
                                                setRemoving(entry);
                                                setRemoveOpen(true);
                                            }}
                                            aria-label={t('library.imported.removeLabel', {
                                                title: entry.title,
                                            })}
                                            className={cn(platformDangerButton, 'shrink-0')}
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                            {t('library.imported.remove')}
                                        </button>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {canImport ? (
                <section aria-labelledby={`${searchId}-search`} className="space-y-4">
                    <h3
                        id={`${searchId}-search`}
                        className="border-b border-[var(--platform-line-strong)] pb-3 text-lg font-bold text-[var(--platform-ink)]"
                    >
                        {t('library.search.title')}
                    </h3>
                    <form
                        role="search"
                        onSubmit={submitSearch}
                        className="flex flex-col gap-3 sm:flex-row sm:items-end"
                    >
                        <div className="min-w-0 flex-1">
                            <label htmlFor={searchId} className={platformFieldLabel}>
                                {t('library.search.label')}
                            </label>
                            <input
                                id={searchId}
                                type="search"
                                value={query}
                                maxLength={100}
                                placeholder={t('library.search.placeholder')}
                                onChange={(event) => setQuery(event.target.value)}
                                className={cn(platformField, 'mt-2')}
                            />
                        </div>
                        <button type="submit" className={platformPrimaryButton}>
                            <Search className="h-4 w-4" aria-hidden="true" />
                            {t('library.search.submit')}
                        </button>
                    </form>

                    {limitReached ? (
                        <p className="flex items-start gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-3 text-sm font-semibold leading-6 text-[var(--platform-ink)]">
                            <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                            {t('library.errors.limit', { limit: LIBRARY_IMPORT_LIMIT })}
                        </p>
                    ) : null}

                    <p
                        role="status"
                        className="flex min-h-6 items-center gap-2 text-sm text-[var(--platform-ink-muted)]"
                    >
                        {results.status === 'loading' ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                {t('library.search.loading')}
                            </>
                        ) : found ? (
                            t('library.search.results', { count: found.page.totalElements })
                        ) : null}
                    </p>

                    {results.status === 'error' ? (
                        <div role="alert" className="space-y-3">
                            <p className={platformErrorText}>{t('library.search.error')}</p>
                            <button
                                type="button"
                                onClick={() => setAttempt((count) => count + 1)}
                                className={platformSecondaryButton}
                            >
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                {t('library.retry')}
                            </button>
                        </div>
                    ) : null}

                    {found && found.content.length > 0 ? (
                        <ul
                            aria-busy={results.status === 'loading'}
                            className={cn(
                                'border-t border-[var(--platform-line-strong)]',
                                results.status === 'loading' && 'opacity-60',
                            )}
                        >
                            {found.content.map((problem) => (
                                <li
                                    key={problem.id}
                                    className="flex flex-col gap-3 border-b border-[var(--platform-line)] py-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0">
                                        <Link
                                            href={`/problems/${problem.id}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex min-h-11 items-center gap-2 break-words font-bold text-[var(--platform-ink)] underline decoration-[var(--platform-line-strong)] underline-offset-4 hover:decoration-[var(--platform-violet)]"
                                        >
                                            <bdi dir={textDirection(problem.title, pageDirection)}>
                                                {problem.title}
                                            </bdi>
                                            <ExternalLink
                                                className="h-4 w-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="sr-only">
                                                {t('library.search.opensInNewTab')}
                                            </span>
                                        </Link>
                                        <p className="text-xs font-semibold text-[var(--platform-ink-muted)]">
                                            {[
                                                DIFFICULTIES.includes(problem.difficulty)
                                                    ? t(`problemDifficulty.${problem.difficulty}`)
                                                    : problem.difficulty,
                                                problem.evaluationType,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                        <SkillTagChips
                                            tags={problem.skillTags}
                                            teachingOnly
                                            className="mt-2"
                                        />
                                        {rowError?.id === problem.id ? (
                                            <p
                                                role="alert"
                                                className={cn(platformErrorText, 'mt-2')}
                                            >
                                                {rowError.text}
                                            </p>
                                        ) : null}
                                    </div>
                                    {problem.imported ? (
                                        // The same button as before the import, so the keyboard
                                        // stays where the import was made.
                                        <button
                                            type="button"
                                            aria-disabled="true"
                                            aria-label={t('library.search.alreadyImportedLabel', {
                                                title: problem.title,
                                            })}
                                            className={cn(
                                                platformSecondaryButton,
                                                softDisabled,
                                                'shrink-0',
                                            )}
                                        >
                                            <Check className="h-4 w-4" aria-hidden="true" />
                                            {t('library.search.alreadyImported')}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => void importProblem(problem)}
                                            disabled={limitReached}
                                            aria-disabled={importingId !== null || undefined}
                                            aria-label={t('library.search.importLabel', {
                                                title: problem.title,
                                            })}
                                            className={cn(
                                                platformSecondaryButton,
                                                softDisabled,
                                                'shrink-0 font-bold',
                                            )}
                                        >
                                            {importingId === problem.id ? (
                                                <Loader2
                                                    className="h-4 w-4 animate-spin"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <Plus className="h-4 w-4" aria-hidden="true" />
                                            )}
                                            {t('library.search.import')}
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : null}

                    {found && found.content.length === 0 ? (
                        <p className="border-y border-[var(--platform-line)] bg-[var(--platform-paper-strong)] p-5 text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {t('library.search.empty')}
                        </p>
                    ) : null}

                    {found && totalPages > 1 ? (
                        <nav
                            aria-label={t('pagination.label', {
                                section: t('library.search.title'),
                            })}
                            className="flex flex-col items-center justify-between gap-4 pt-2 sm:flex-row"
                        >
                            <button
                                type="button"
                                onClick={() => setPage((current) => Math.max(0, current - 1))}
                                aria-disabled={page === 0 || undefined}
                                className={cn(platformSecondaryButton, softDisabled)}
                            >
                                <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                                {t('pagination.previous')}
                            </button>
                            <p className="font-mono text-sm font-semibold tabular-nums text-[var(--platform-ink-muted)]">
                                {t('pagination.page', { page: page + 1, pages: totalPages })}
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    setPage((current) => Math.min(totalPages - 1, current + 1))
                                }
                                aria-disabled={page + 1 >= totalPages || undefined}
                                className={cn(platformSecondaryButton, softDisabled)}
                            >
                                {t('pagination.next')}
                                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                            </button>
                        </nav>
                    ) : null}
                </section>
            ) : null}

            <PlatformConfirmDialog
                open={removeOpen}
                onOpenChange={setRemoveOpen}
                title={t('library.remove.title', {
                    title: isolated(removing?.title ?? '', pageDirection),
                })}
                description={t('library.remove.description')}
                confirmLabel={t('library.remove.confirm')}
                cancelLabel={t('library.remove.cancel')}
                onConfirm={() => void removeImport()}
                pending={removePending}
                error={removeError}
                destructive
            />
        </div>
    );
}
