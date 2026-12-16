'use client';

import { useEffect, useRef } from 'react';
import { ArrowLeft, Check, Minus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { platformPanel, platformPrimaryButton } from '@/components/platform-control-styles';
import { TheoryQuestionCard } from '@/components/theory/theory-question';
import { Link } from '@/i18n/routing';
import { correctCount, type TheorySession } from '@/lib/theory';

/**
 * How a finished session went (task T-17): the score, then every question with the
 * student's answer, the right one and the explanation.
 */
export function TheoryResults({ session }: { session: TheorySession }) {
    const t = useTranslations('theory');
    const locale = useLocale();
    const headingRef = useRef<HTMLHeadingElement>(null);
    const correct = correctCount(session);
    const total = session.questions.length;
    const wrong = session.questions.filter((question) => question.correct === false).length;
    const minutes =
        session.kind === 'SIMULATION' && session.finishedAt
            ? Math.max(
                  1,
                  Math.round(
                      (Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000,
                  ),
              )
            : null;

    useEffect(() => {
        headingRef.current?.focus();
    }, []);

    return (
        <div>
            <section
                aria-labelledby="theory-results-heading"
                className={`${platformPanel} bg-[var(--platform-paper-strong)] p-5 sm:p-8`}
            >
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                    {t(`kinds.${session.kind}`)}
                </p>
                <h1
                    id="theory-results-heading"
                    ref={headingRef}
                    tabIndex={-1}
                    className="mt-2 text-3xl font-bold tracking-[-0.035em] text-[var(--platform-ink)] focus:outline-none sm:text-4xl"
                >
                    {t('results.title', { correct, total })}
                </h1>
                <p className="mt-2 text-base text-[var(--platform-ink-muted-strong)]">
                    {t('results.points', { score: session.score ?? 0, max: session.maxScore })}
                    {minutes !== null ? ` · ${t('results.time', { minutes })}` : ''}
                </p>
                <p className="mt-3 max-w-[60ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                    {correct === total
                        ? t('results.perfect')
                        : wrong === 0
                          ? t('results.skippedHint')
                          : session.kind === 'REVIEW'
                            ? t('results.reviewHint')
                            : t('results.mistakesHint')}
                </p>
                <div className="mt-5">
                    <Link href="/theory" className={platformPrimaryButton}>
                        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        {t('results.back')}
                    </Link>
                </div>
            </section>

            <section aria-labelledby="theory-review-heading" className="mt-10">
                <h2
                    id="theory-review-heading"
                    className="text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                >
                    {t('results.reviewTitle')}
                </h2>
                <ol className="mt-5 space-y-4">
                    {session.questions.map((question, index) => {
                        const status =
                            question.chosenOption === null
                                ? 'skipped'
                                : question.correct
                                  ? 'correct'
                                  : 'wrong';
                        const headingId = `theory-review-${question.id}`;
                        return (
                            <li
                                key={question.id}
                                className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)]"
                            >
                                <details open={status !== 'correct'} className="group">
                                    <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] sm:px-5">
                                        <span
                                            aria-hidden="true"
                                            className={
                                                status === 'correct'
                                                    ? 'grid h-7 w-7 shrink-0 place-items-center bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950'
                                                    : status === 'wrong'
                                                      ? 'grid h-7 w-7 shrink-0 place-items-center bg-red-700 text-white dark:bg-red-400 dark:text-red-950'
                                                      : 'grid h-7 w-7 shrink-0 place-items-center border border-[var(--platform-line-strong)] text-[var(--platform-ink-muted-strong)]'
                                            }
                                        >
                                            {status === 'correct' ? (
                                                <Check className="h-4 w-4" />
                                            ) : status === 'wrong' ? (
                                                <X className="h-4 w-4" />
                                            ) : (
                                                <Minus className="h-4 w-4" />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span
                                                id={headingId}
                                                className="block text-sm font-bold text-[var(--platform-ink)]"
                                            >
                                                {t('results.question', {
                                                    number: index + 1,
                                                    topic: t(`topics.${question.topic}`),
                                                })}
                                            </span>
                                            <span className="block text-xs text-[var(--platform-ink-muted-strong)]">
                                                {t(`results.status.${status}`)} ·{' '}
                                                {t('points', { count: question.points })}
                                            </span>
                                        </span>
                                    </summary>
                                    <div className="border-t border-[var(--platform-line)] px-4 py-5 sm:px-5">
                                        <TheoryQuestionCard
                                            question={question}
                                            locale={locale}
                                            selected={question.chosenOption}
                                            locked
                                            headingId={headingId}
                                        />
                                    </div>
                                </details>
                            </li>
                        );
                    })}
                </ol>
            </section>
        </div>
    );
}
