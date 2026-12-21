'use client';

import { trackLater } from '@/lib/analytics/later';
import { useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Lightbulb, Loader2, Lock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { hintHtml, revealHints, type ProblemHints } from '@/lib/problem-guidance';
import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';
import { RichHtml } from '@/components/rich-html';

/**
 * Progressive hints on a problem page (task T-18). The student opens them one at a time;
 * the platform remembers how many. During the problem's round, or while the student
 * simulates it, they stay closed.
 */
export function ProblemHintsSection({
    problemId,
    initial,
    testAccess = false,
}: {
    problemId: number;
    initial: ProblemHints | null;
    testAccess?: boolean;
}) {
    const t = useTranslations('problemGuidance.hints');
    const tCommon = useTranslations('common');
    const locale = useLocale();
    const pathname = usePathname();
    const [hints, setHints] = useState<ProblemHints | null>(initial);
    const [opening, setOpening] = useState(false);
    const [failed, setFailed] = useState(false);

    const revealed = useMemo(
        () =>
            (hints?.hints ?? []).map((hint) => ({
                position: hint.position,
                html: normalizeAuthoredHtmlAnchorTargets(hintHtml(hint, locale)),
            })),
        [hints, locale],
    );

    if (!hints || hints.total === 0) return null;

    const openNext = async () => {
        setOpening(true);
        setFailed(false);
        try {
            setHints(await revealHints(problemId, hints.revealed + 1));
            // Which hint, of how many: how much help a problem takes.
            if (!testAccess) {
                void trackLater('hint_reveal', {
                    eventCategory: 'problem',
                    problemId: String(problemId),
                    hintPosition: hints.revealed + 1,
                    hintsTotal: hints.total,
                });
            }
        } catch (error) {
            console.error('[Hints] Opening a hint failed:', error);
            setFailed(true);
        } finally {
            setOpening(false);
        }
    };

    const nextPosition = hints.revealed + 1;
    const lockMessage =
        hints.lock === 'ROUND_RUNNING'
            ? t('lockedRound')
            : hints.lock === 'SIMULATION_RUNNING'
              ? t('lockedSimulation')
              : null;

    return (
        <section
            aria-labelledby="problem-hints-heading"
            className="mt-8 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] shadow-[6px_6px_0_var(--platform-line)]"
        >
            <div className="flex flex-col gap-2 border-b border-[var(--platform-line)] bg-[var(--platform-paper-strong)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <h2
                    id="problem-hints-heading"
                    className="flex items-center gap-2 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                >
                    <Lightbulb
                        className="h-5 w-5 text-[var(--platform-coral-strong)]"
                        aria-hidden="true"
                    />
                    {t('title')}
                </h2>
                <p className="text-sm font-semibold text-[var(--platform-ink-muted-strong)]">
                    {t('progress', { revealed: hints.revealed, total: hints.total })}
                </p>
            </div>

            <div className="space-y-5 px-5 py-5 sm:px-7">
                {revealed.length > 0 && (
                    <ol className="space-y-4">
                        {revealed.map((hint) => (
                            <li
                                key={hint.position}
                                className="border-s-4 border-[var(--platform-citron)] ps-4"
                            >
                                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                                    {t('hintNumber', { number: hint.position })}
                                </p>
                                <RichHtml
                                    className="themed-html mt-1 text-sm leading-relaxed text-[var(--platform-ink)] sm:text-base [&_p]:max-w-[72ch]"
                                    html={hint.html}
                                    formulaTooltip={tCommon('clickToCopyFormula')}
                                />
                            </li>
                        ))}
                    </ol>
                )}

                {lockMessage ? (
                    <p className="flex items-start gap-2 text-sm text-[var(--platform-ink-muted-strong)]">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        {lockMessage}
                    </p>
                ) : hints.lock === 'SIGN_IN' ? (
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t('signInPrompt')}{' '}
                        <Link
                            href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                            rel="nofollow"
                            className="font-bold text-[var(--platform-violet-strong)] underline underline-offset-4 dark:text-[var(--platform-violet)]"
                        >
                            {t('signIn')}
                        </Link>
                    </p>
                ) : hints.revealed < hints.total ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={openNext}
                            disabled={opening}
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-citron)] px-4 text-sm font-bold text-[var(--platform-on-accent)] shadow-[3px_3px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
                        >
                            {opening ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                            )}
                            {t('open', { number: nextPosition })}
                        </button>
                        <p className="text-sm text-[var(--platform-ink-muted)]">
                            {hints.revealed === 0 ? t('tryFirst') : t('oneAtATime')}
                        </p>
                    </div>
                ) : (
                    <p className="text-sm text-[var(--platform-ink-muted)]">{t('allOpen')}</p>
                )}
                {failed && (
                    <p
                        role="alert"
                        className="text-sm font-semibold text-red-700 dark:text-red-300"
                    >
                        {t('error')}
                    </p>
                )}
            </div>
        </section>
    );
}
