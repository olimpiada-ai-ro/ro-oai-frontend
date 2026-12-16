'use client';

import { useState } from 'react';
import {
    ArrowRight,
    CalendarCheck,
    ExternalLink,
    Flame,
    Loader2,
    RotateCcw,
    Timer,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    platformErrorText,
    platformPanel,
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import { PlatformSectionHeading } from '@/components/platform-page-shell';
import { Link, useRouter } from '@/i18n/routing';
import { formatRomanianDate } from '@/lib/classes';
import {
    groupTopicsBySection,
    startDailyQuiz,
    startMistakesReview,
    startTheorySimulation,
    TheoryError,
    topicAccuracy,
    type TheoryOverview,
    type TheorySession,
} from '@/lib/theory';
import { IOAI_SYLLABUS_URL } from '@/lib/sister-sites';

type Action = 'daily' | 'review' | 'simulation';

/**
 * The theory trainer's home (task T-17): today's five questions and the streak, a
 * review of one's mistakes, timed simulations, and how one stands on each topic the IOAI
 * syllabus asks for in theory.
 */
export function TheoryHome({ overview }: { overview: TheoryOverview }) {
    const t = useTranslations('theory');
    const locale = useLocale();
    const router = useRouter();
    const [starting, setStarting] = useState<Action | null>(null);
    const [failed, setFailed] = useState<{ action: Action; message: string } | null>(null);

    const { daily, streak, simulation } = overview;
    const groups = groupTopicsBySection(overview.topics);

    const start = async (action: Action, request: () => Promise<TheorySession>) => {
        setStarting(action);
        setFailed(null);
        try {
            const session = await request();
            router.push(`/theory/session/${session.id}`);
        } catch (caught) {
            console.error('[Theory] Starting a session failed:', caught);
            const status = caught instanceof TheoryError ? caught.status : 0;
            setFailed({
                action,
                message:
                    status === 403
                        ? t('errors.closed')
                        : status === 409
                          ? t('errors.notEnough')
                          : t('errors.start'),
            });
            setStarting(null);
        }
    };

    const errorFor = (action: Action) =>
        failed?.action === action ? (
            <p role="alert" className={`${platformErrorText} mt-3`}>
                {failed.message}
            </p>
        ) : null;

    const spinner = <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />;

    return (
        <>
            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <section
                    aria-labelledby="theory-daily-heading"
                    className={`${platformPanel} bg-[var(--platform-paper-strong)] p-5 sm:p-7`}
                >
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                        {t('daily.eyebrow')}
                    </p>
                    <h2
                        id="theory-daily-heading"
                        className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
                    >
                        {daily.state === 'DONE'
                            ? t('daily.doneTitle', { correct: daily.correct, total: daily.total })
                            : daily.state === 'IN_PROGRESS'
                              ? t('daily.resumeTitle', {
                                    answered: daily.answered,
                                    total: daily.total,
                                })
                              : t('daily.title', { total: daily.total })}
                    </h2>
                    <p className="mt-2 max-w-[60ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        {daily.state === 'DONE'
                            ? t('daily.doneDescription')
                            : t('daily.description')}
                    </p>

                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                        {daily.state === 'DONE' && daily.sessionId !== null ? (
                            <Link
                                href={`/theory/session/${daily.sessionId}`}
                                className={platformSecondaryButton}
                            >
                                {t('daily.review')}
                                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                            </Link>
                        ) : (
                            <button
                                type="button"
                                disabled={starting !== null}
                                onClick={() => start('daily', startDailyQuiz)}
                                className={platformPrimaryButton}
                            >
                                {starting === 'daily' ? (
                                    spinner
                                ) : (
                                    <ArrowRight
                                        className="h-4 w-4 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                )}
                                {daily.state === 'IN_PROGRESS'
                                    ? t('daily.resume')
                                    : t('daily.start')}
                            </button>
                        )}
                    </div>
                    {errorFor('daily')}

                    <div className="mt-6 flex items-start gap-3 border-t border-[var(--platform-line)] pt-5">
                        <Flame
                            className={
                                streak.current > 0
                                    ? 'mt-0.5 h-5 w-5 shrink-0 text-[var(--platform-coral-strong)]'
                                    : 'mt-0.5 h-5 w-5 shrink-0 text-[var(--platform-ink-muted)]'
                            }
                            aria-hidden="true"
                        />
                        <div>
                            <p className="text-sm font-bold text-[var(--platform-ink)]">
                                {t('streak.current', { count: streak.current })}
                            </p>
                            <p className="mt-0.5 text-sm text-[var(--platform-ink-muted-strong)]">
                                {streak.current > 0 && !streak.doneToday
                                    ? t('streak.keep')
                                    : streak.longest > streak.current
                                      ? t('streak.longest', { count: streak.longest })
                                      : streak.current > 0
                                        ? t('streak.best')
                                        : t('streak.none')}
                            </p>
                        </div>
                    </div>
                </section>

                <div className="grid gap-6">
                    <section
                        aria-labelledby="theory-mistakes-heading"
                        className={`${platformPanel} p-5 sm:p-6`}
                    >
                        <h2
                            id="theory-mistakes-heading"
                            className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                        >
                            <RotateCcw
                                className="h-5 w-5 text-[var(--platform-violet)]"
                                aria-hidden="true"
                            />
                            {t('mistakes.title')}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                            {overview.mistakes > 0
                                ? t('mistakes.description', { count: overview.mistakes })
                                : t('mistakes.none')}
                        </p>
                        {overview.mistakes > 0 && (
                            <button
                                type="button"
                                disabled={starting !== null}
                                onClick={() => start('review', startMistakesReview)}
                                className={`${platformSecondaryButton} mt-4`}
                            >
                                {starting === 'review' ? (
                                    spinner
                                ) : (
                                    <ArrowRight
                                        className="h-4 w-4 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                )}
                                {t('mistakes.start')}
                            </button>
                        )}
                        {errorFor('review')}
                    </section>

                    <section
                        aria-labelledby="theory-simulation-heading"
                        className={`${platformPanel} p-5 sm:p-6`}
                    >
                        <h2
                            id="theory-simulation-heading"
                            className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                        >
                            <Timer
                                className="h-5 w-5 text-[var(--platform-violet)]"
                                aria-hidden="true"
                            />
                            {t('simulation.title')}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                            {simulation.available
                                ? t('simulation.description', {
                                      questions: simulation.questions,
                                      minutes: simulation.minutes,
                                  })
                                : t('simulation.unavailable', { questions: simulation.questions })}
                        </p>
                        {simulation.available && (
                            <button
                                type="button"
                                disabled={starting !== null}
                                onClick={() => start('simulation', startTheorySimulation)}
                                className={`${platformSecondaryButton} mt-4`}
                            >
                                {starting === 'simulation' ? (
                                    spinner
                                ) : (
                                    <ArrowRight
                                        className="h-4 w-4 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                )}
                                {simulation.running
                                    ? t('simulation.resume')
                                    : t('simulation.start')}
                            </button>
                        )}
                        {errorFor('simulation')}
                        {simulation.recent.length > 0 && (
                            <div className="mt-5 border-t border-[var(--platform-line)] pt-4">
                                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                                    {t('simulation.recent')}
                                </h3>
                                <ul className="mt-2 divide-y divide-[var(--platform-line)]">
                                    {simulation.recent.map((entry) => (
                                        <li key={entry.id}>
                                            <Link
                                                href={`/theory/session/${entry.id}`}
                                                className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm text-[var(--platform-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                                            >
                                                <time
                                                    dateTime={entry.finishedAt ?? entry.startedAt}
                                                >
                                                    {formatRomanianDate(
                                                        entry.finishedAt ?? entry.startedAt,
                                                        locale,
                                                    )}
                                                </time>
                                                <span className="font-bold tabular-nums">
                                                    {t('simulation.score', {
                                                        score: entry.score ?? 0,
                                                        max: entry.maxScore,
                                                    })}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </section>
                </div>
            </div>

            <section aria-labelledby="theory-topics-heading" className="mt-12">
                <PlatformSectionHeading
                    titleId="theory-topics-heading"
                    title={t('topicsTitle')}
                    description={t('topicsDescription')}
                    action={
                        <a
                            href={IOAI_SYLLABUS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={platformSecondaryButton}
                        >
                            {t('syllabus')}
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            <span className="sr-only">{t('opensInNewTab')}</span>
                        </a>
                    }
                />
                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    {groups.map((group) => (
                        <section
                            key={group.section}
                            aria-labelledby={`theory-section-${group.section}`}
                            className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)]"
                        >
                            <div className="flex items-baseline justify-between gap-3 border-b border-[var(--platform-line)] bg-[var(--platform-paper-strong)] px-4 py-3 sm:px-5">
                                <h3
                                    id={`theory-section-${group.section}`}
                                    className="text-base font-bold text-[var(--platform-ink)]"
                                >
                                    {t(`sections.${group.section}`)}
                                </h3>
                                <p className="shrink-0 text-xs font-semibold tabular-nums text-[var(--platform-ink-muted-strong)]">
                                    {t('answeredOf', {
                                        answered: group.answered,
                                        total: group.questions,
                                    })}
                                </p>
                            </div>
                            <ul className="divide-y divide-[var(--platform-line)]">
                                {group.topics.map((topic) => {
                                    const accuracy = topicAccuracy(topic);
                                    return (
                                        <li key={topic.topic} className="px-4 py-3 sm:px-5">
                                            <div className="flex items-baseline justify-between gap-3">
                                                <p className="text-sm font-semibold text-[var(--platform-ink)]">
                                                    {t(`topics.${topic.topic}`)}
                                                </p>
                                                <p className="shrink-0 text-sm tabular-nums text-[var(--platform-ink-muted-strong)]">
                                                    {accuracy === null
                                                        ? t('notAnswered')
                                                        : t('correctOf', {
                                                              correct: topic.correct,
                                                              answered: topic.answered,
                                                          })}
                                                </p>
                                            </div>
                                            <div
                                                className="mt-2 h-1.5 bg-[var(--platform-paper-strong)]"
                                                aria-hidden="true"
                                            >
                                                <div
                                                    className="h-full bg-[var(--platform-violet)]"
                                                    style={{ width: `${accuracy ?? 0}%` }}
                                                />
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ))}
                </div>
            </section>
        </>
    );
}
