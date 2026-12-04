'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertCircle, BookOpen, FilePenLine, Loader2, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Textarea } from '@/components/ui/textarea';
import {
    CompetitionHostingApiError,
    HOSTING_PREVIEW_MAX_LENGTH,
    previewCompetitionHostingMarkdown,
} from '@/lib/competition-hosting';
import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';
import { renderLatex } from '@/lib/render-latex';
import { cn } from '@/lib/utils';

type Tab = 'write' | 'preview';
type Failure = 'limit' | 'generic';

const tabClassName =
    'inline-flex min-h-11 items-center gap-2 border-b-[3px] border-transparent px-4 text-sm font-bold text-[var(--platform-ink-muted)] aria-selected:border-[var(--platform-violet)] aria-selected:text-[var(--platform-ink)]';

/**
 * A Markdown text of a competition, its description or its rules, with a "write" and a
 * "preview" tab (task R-10). The preview is rendered by the server, with the same
 * sanitizer as the page participants read, and then prepared as that page prepares it:
 * top headings one level down and formulas drawn.
 */
export function HostingMarkdownField({
    id,
    label,
    value,
    onChange,
    disabled = false,
    maxLength,
    textareaClassName,
}: {
    /** The textarea's id; the tabs and panels derive theirs from it. */
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    maxLength?: number;
    textareaClassName?: string;
}) {
    const t = useTranslations('competitionHosting.markdown');
    const hintId = useId();
    const [tab, setTab] = useState<Tab>('write');
    const [rendered, setRendered] = useState<{ markdown: string; html: string } | null>(null);
    const [failure, setFailure] = useState<{ markdown: string; kind: Failure } | null>(null);
    const [loading, setLoading] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const latestRequest = useRef(0);
    const writeTabRef = useRef<HTMLButtonElement>(null);
    const previewTabRef = useRef<HTMLButtonElement>(null);

    const empty = value.trim() === '';
    const tooLong = value.length > HOSTING_PREVIEW_MAX_LENGTH;
    const current = rendered?.markdown === value ? rendered : null;
    // A failure is shown only for the text it happened with.
    const failed = failure?.markdown === value ? failure.kind : null;
    // Ask the server only for a text that is shown, can be rendered and was not rendered yet.
    const needsRender = tab === 'preview' && !empty && !tooLong && !current;

    useEffect(() => {
        if (!needsRender) return;

        const request = ++latestRequest.current;
        setLoading(true);
        setFailure(null);
        previewCompetitionHostingMarkdown(value)
            .then((html) => {
                if (request === latestRequest.current) setRendered({ markdown: value, html });
            })
            .catch((caught: unknown) => {
                if (request !== latestRequest.current) return;
                console.error('[Competition hosting] The preview failed:', caught);
                const limited =
                    caught instanceof CompetitionHostingApiError && caught.status === 429;
                setFailure({ markdown: value, kind: limited ? 'limit' : 'generic' });
            })
            .finally(() => {
                if (request === latestRequest.current) setLoading(false);
            });

        return () => {
            // An answer for a text that is no longer shown is dropped.
            latestRequest.current += 1;
            setLoading(false);
        };
    }, [needsRender, value, attempt]);

    const html = useMemo(
        () =>
            current
                ? normalizeAuthoredHtmlAnchorTargets(
                      renderLatex(current.html.replace(/<(\/?)h1(\b[^>]*)>/gi, '<$1h2$2>')),
                  )
                : '',
        [current],
    );

    const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
        const index = tab === 'preview' ? 1 : 0;
        let next: number | null = null;
        if (event.key === 'ArrowRight') next = (index + direction + 2) % 2;
        if (event.key === 'ArrowLeft') next = (index - direction + 2) % 2;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = 1;
        if (next === null) return;

        event.preventDefault();
        setTab(next === 0 ? 'write' : 'preview');
        (next === 0 ? writeTabRef : previewTabRef).current?.focus();
    };

    return (
        <div>
            <label htmlFor={id} className="text-sm font-bold">
                {label}
            </label>
            <div
                role="tablist"
                aria-label={t('tabsLabel', { field: label })}
                aria-orientation="horizontal"
                className="mt-2 flex border-b border-[var(--platform-line-strong)]"
            >
                <button
                    ref={writeTabRef}
                    id={`${id}-write-tab`}
                    type="button"
                    role="tab"
                    aria-selected={tab === 'write'}
                    aria-controls={`${id}-write-panel`}
                    tabIndex={tab === 'write' ? 0 : -1}
                    onClick={() => setTab('write')}
                    onKeyDown={handleTabKeyDown}
                    className={tabClassName}
                >
                    <FilePenLine className="h-4 w-4" aria-hidden="true" />
                    {t('write')}
                </button>
                <button
                    ref={previewTabRef}
                    id={`${id}-preview-tab`}
                    type="button"
                    role="tab"
                    aria-selected={tab === 'preview'}
                    aria-controls={`${id}-preview-panel`}
                    tabIndex={tab === 'preview' ? 0 : -1}
                    onClick={() => setTab('preview')}
                    onKeyDown={handleTabKeyDown}
                    className={tabClassName}
                >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    {t('preview')}
                </button>
            </div>

            <div
                id={`${id}-write-panel`}
                role="tabpanel"
                aria-labelledby={`${id}-write-tab`}
                hidden={tab !== 'write'}
            >
                <Textarea
                    id={id}
                    value={value}
                    maxLength={maxLength}
                    disabled={disabled}
                    aria-describedby={hintId}
                    onChange={(event) => onChange(event.target.value)}
                    className={cn(
                        'mt-3 rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper)]',
                        textareaClassName,
                    )}
                />
                <p id={hintId} className="mt-2 text-xs leading-5 text-[var(--platform-ink-muted)]">
                    {t('hint')}
                </p>
            </div>

            <div
                id={`${id}-preview-panel`}
                role="tabpanel"
                aria-labelledby={`${id}-preview-tab`}
                tabIndex={0}
                hidden={tab !== 'preview'}
                className="mt-3 min-h-40 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4 sm:p-6"
            >
                {empty ? (
                    <p className="text-sm text-[var(--platform-ink-muted)]">{t('empty')}</p>
                ) : tooLong ? (
                    <p
                        role="alert"
                        className="flex items-start gap-2 text-sm leading-6 text-[var(--platform-ink)]"
                    >
                        <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                        {t('tooLong', { max: HOSTING_PREVIEW_MAX_LENGTH, count: value.length })}
                    </p>
                ) : failed ? (
                    <div role="alert" className="space-y-3 text-sm leading-6">
                        <p className="flex items-start gap-2 font-semibold text-red-800 dark:text-red-200">
                            <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                            {t(`errors.${failed}`)}
                        </p>
                        <button
                            type="button"
                            onClick={() => setAttempt((count) => count + 1)}
                            className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] px-4 text-sm font-bold text-[var(--platform-ink)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {t('retry')}
                        </button>
                    </div>
                ) : current && !html.trim() ? (
                    // The sanitizer may leave nothing, for example of a text that is only a script.
                    <p className="text-sm text-[var(--platform-ink-muted)]">{t('blank')}</p>
                ) : current ? (
                    <div
                        className="themed-html min-w-0 max-w-[75ch] overflow-x-auto break-words text-[var(--platform-ink)]"
                        dangerouslySetInnerHTML={{ __html: html }}
                    />
                ) : (
                    <p
                        role="status"
                        className="flex items-center gap-2 text-sm text-[var(--platform-ink-muted)]"
                    >
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : null}
                        {t('loading')}
                    </p>
                )}
            </div>
        </div>
    );
}
