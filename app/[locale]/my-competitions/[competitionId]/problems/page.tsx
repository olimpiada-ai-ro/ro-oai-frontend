import type { Metadata } from 'next';
import { redirect, unstable_rethrow } from 'next/navigation';
import { ArrowLeft, ArrowRight, FilePlus2, Info, LockKeyhole, Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { LibraryImports } from '@/components/competition-hosting/library-imports';
import { PlatformEmptyState } from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import {
    getHostedCompetitionProblemProposals,
    getLibraryImports,
    getMyHostedCompetition,
    type HostedCompetition,
    type LibraryImport,
} from '@/lib/competition-hosting';
import { withMessages } from '@/lib/page-messages';
import { getLocaleDirection } from '@/lib/i18n-config';
import type { Locale } from '@/lib/types';
import { textDirection } from '@/lib/text-direction';

type Props = {
    params: Promise<{ locale: string; competitionId: string }>;
    searchParams: Promise<{ problemPage?: string | string[] }>;
};
export const metadata: Metadata = { robots: { index: false, follow: false } };

function parsePage(value: string | string[] | undefined): number {
    const candidate = Array.isArray(value) ? value[0] : value;
    const parsed = /^\d+$/.test(candidate ?? '') ? Number(candidate) : Number.NaN;
    return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 100_000) : 1;
}

/** What the round imported from the library (task R-10); null when it cannot be loaded. */
async function loadLibraryImports(competitionId: number): Promise<LibraryImport[] | null> {
    try {
        return await getLibraryImports(competitionId);
    } catch (error) {
        unstable_rethrow(error);
        console.error('[Competition hosting] Failed to load the library imports:', error);
        return null;
    }
}

/** Which rule keeps this round from importing, when the round's own data shows it. */
function importBlocker(
    competition: HostedCompetition,
): 'public' | 'started' | 'notApproved' | null {
    if (competition.access === 'PUBLIC') return 'public';
    if (competition.lifecycle !== 'UPCOMING') return 'started';
    return competition.permissions.approvedHosting ? null : 'notApproved';
}

async function HostedCompetitionProblemsPage({ params, searchParams }: Props) {
    const [{ locale, competitionId }, query] = await Promise.all([params, searchParams]);
    const id = Number(competitionId);
    const requestedPage = parsePage(query.problemPage);
    const [competition, problems, libraryImports, t] = await Promise.all([
        getMyHostedCompetition(id),
        getHostedCompetitionProblemProposals(id),
        loadLibraryImports(id),
        getTranslations('competitionHosting'),
    ]);
    const canImport = competition.permissions.canImportLibraryProblems;
    const blocker = canImport ? null : importBlocker(competition);
    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(problems.length / pageSize));
    if (requestedPage > totalPages) {
        redirect(`/${locale}/my-competitions/${id}/problems?problemPage=${totalPages}`);
    }
    const visibleProblems = problems.slice(
        (requestedPage - 1) * pageSize,
        requestedPage * pageSize,
    );

    return (
        <div className="space-y-7">
            <div className="flex flex-col gap-4 border-b border-[var(--platform-line-strong)] pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="font-mono text-xs font-bold text-[var(--platform-violet)]">01</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-[-0.035em] text-[var(--platform-ink)]">
                        {t('organizer.problems.title')}
                    </h2>
                    <p className="mt-2 max-w-[68ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('organizer.problems.description')}
                    </p>
                </div>
                {competition.permissions.canSubmitProblems ? (
                    <Link
                        href={`/my-competitions/${competition.id}/problems/new`}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[var(--platform-violet)] px-5 text-sm font-bold text-white dark:text-[var(--platform-on-accent)]"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {t('organizer.problems.add')}
                    </Link>
                ) : null}
            </div>

            {problems.length === 0 ? (
                <PlatformEmptyState
                    icon={FilePlus2}
                    title={t('organizer.problems.emptyTitle')}
                    description={t('organizer.problems.emptyDescription')}
                    action={
                        competition.permissions.canSubmitProblems ? (
                            <Link
                                href={`/my-competitions/${competition.id}/problems/new`}
                                className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] px-4 text-sm font-bold"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                {t('organizer.problems.add')}
                            </Link>
                        ) : null
                    }
                />
            ) : (
                <div>
                    <ol className="border-y border-[var(--platform-line-strong)]">
                        {visibleProblems.map((problem, index) => (
                            <li
                                key={problem.id}
                                className="border-b border-[var(--platform-line)] last:border-b-0"
                            >
                                <Link
                                    href={`/my-competitions/${competition.id}/problems/${problem.id}`}
                                    className="group grid min-h-28 gap-4 px-2 py-5 hover:bg-[var(--platform-paper-strong)] sm:grid-cols-[3rem_minmax(0,1fr)_11rem_7rem_auto] sm:items-center"
                                >
                                    <span className="font-mono text-xs font-bold text-[var(--platform-violet)]">
                                        {String(
                                            (requestedPage - 1) * pageSize + index + 1,
                                        ).padStart(2, '0')}
                                    </span>
                                    <span>
                                        <span
                                            dir={textDirection(
                                                problem.title,
                                                getLocaleDirection(locale as Locale),
                                            )}
                                            className="block text-lg font-bold text-[var(--platform-ink)]"
                                        >
                                            {problem.title || t('requestEditor.problems.untitled')}
                                        </span>
                                        <span className="mt-1 block text-xs text-[var(--platform-ink-muted)]">
                                            {t(`problemStatus.${problem.status}`)}
                                        </span>
                                    </span>
                                    <span className="inline-flex min-h-8 w-fit items-center border border-[var(--platform-line-strong)] px-2.5 text-xs font-bold">
                                        {problem.evaluationType}
                                    </span>
                                    <span className="text-xs font-bold text-[var(--platform-ink-muted)]">
                                        {t(`problemDifficulty.${problem.difficulty}`)}
                                    </span>
                                    <span className="grid h-11 w-11 place-items-center border border-[var(--platform-line-strong)] text-[var(--platform-violet)] group-hover:border-[var(--platform-violet)]">
                                        <ArrowRight
                                            className="h-4 w-4 rtl:rotate-180"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ol>
                    {totalPages > 1 ? (
                        <nav
                            aria-label={t('pagination.label', {
                                section: t('organizer.problems.title'),
                            })}
                            className="flex flex-col items-center justify-between gap-4 border-t border-[var(--platform-line-strong)] pt-6 sm:flex-row"
                        >
                            <Link
                                href={`/my-competitions/${id}/problems?problemPage=${Math.max(1, requestedPage - 1)}`}
                                aria-disabled={requestedPage === 1}
                                tabIndex={requestedPage === 1 ? -1 : undefined}
                                className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] px-4 text-sm font-bold text-[var(--platform-ink)] aria-disabled:pointer-events-none aria-disabled:opacity-45"
                            >
                                <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                                {t('pagination.previous')}
                            </Link>
                            <p className="font-mono text-sm font-semibold tabular-nums text-[var(--platform-ink-muted)]">
                                {t('pagination.page', {
                                    page: requestedPage,
                                    pages: totalPages,
                                })}
                            </p>
                            <Link
                                href={`/my-competitions/${id}/problems?problemPage=${Math.min(totalPages, requestedPage + 1)}`}
                                aria-disabled={requestedPage >= totalPages}
                                tabIndex={requestedPage >= totalPages ? -1 : undefined}
                                className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] px-4 text-sm font-bold text-[var(--platform-ink)] aria-disabled:pointer-events-none aria-disabled:opacity-45"
                            >
                                {t('pagination.next')}
                                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                            </Link>
                        </nav>
                    ) : null}
                </div>
            )}

            <section aria-labelledby="library-problems-title" className="space-y-6 pt-6">
                <div className="border-b border-[var(--platform-line-strong)] pb-5">
                    <p className="font-mono text-xs font-bold text-[var(--platform-violet)]">02</p>
                    <h2
                        id="library-problems-title"
                        className="mt-2 text-2xl font-bold tracking-[-0.035em] text-[var(--platform-ink)]"
                    >
                        {t('library.title')}
                    </h2>
                    <p className="mt-2 max-w-[68ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('library.description')}
                    </p>
                </div>
                {canImport ? (
                    <p className="flex max-w-[68ch] items-start gap-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                        {t('library.privateNote')}
                    </p>
                ) : (
                    <div className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-5">
                        <p className="flex items-start gap-2 text-sm font-bold text-[var(--platform-ink)]">
                            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            {t('library.unavailable.title')}
                        </p>
                        <p className="mt-2 max-w-[68ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                            {t('library.unavailable.general')}
                            {blocker ? ` ${t(`library.unavailable.${blocker}`)}` : null}
                        </p>
                    </div>
                )}
                {/* A round that cannot import still lists what it imported earlier. */}
                <LibraryImports
                    competitionId={competition.id}
                    canImport={canImport}
                    initialImports={canImport ? libraryImports : (libraryImports ?? [])}
                />
            </section>
        </div>
    );
}

export default withMessages(['skillTags'], HostedCompetitionProblemsPage);
