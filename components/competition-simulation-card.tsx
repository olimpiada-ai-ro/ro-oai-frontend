'use client';

import { useDirection } from '@radix-ui/react-direction';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Flag, Hourglass, Loader2, Medal, Play, RotateCcw, Timer } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { formatDateTime } from '@/lib/i18n-formatting';
import {
    fetchSimulationState,
    finishSimulation,
    formatCountdown,
    remainingMs,
    startSimulation,
    type SimulationAttempt,
    type SimulationState,
} from '@/lib/simulation';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

/** While a simulation runs, its scores are refreshed this often. */
const REFRESH_INTERVAL_MS = 30_000;

type CompetitionSimulationCardProps = {
    initialState: SimulationState;
    signedIn: boolean;
    className?: string;
};

/**
 * "Simulează": re-run a finished competition on a personal timer with its original duration,
 * then see the place you would have had on the final leaderboard (task T-07).
 */
export function CompetitionSimulationCard({
    initialState,
    signedIn,
    className,
}: CompetitionSimulationCardProps) {
    const t = useTranslations('simulation');
    const locale = useLocale() as Locale;
    const pathname = usePathname();
    const [state, setState] = React.useState(initialState);
    const [busy, setBusy] = React.useState<'start' | 'finish' | null>(null);
    const [confirmingFinish, setConfirmingFinish] = React.useState(false);
    const [error, setError] = React.useState(false);
    const [nowMs, setNowMs] = React.useState(() => Date.parse(initialState.serverTime));
    // Server clock minus browser clock, measured when the browser takes over.
    const [serverOffsetMs, setServerOffsetMs] = React.useState(0);
    // The countdown and dates depend on the browser's clock and time zone, so they are
    // shown only after hydration to keep the server HTML identical.
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => {
        setServerOffsetMs(Date.parse(initialState.serverTime) - Date.now());
        setNowMs(Date.now());
        setMounted(true);
    }, [initialState.serverTime]);

    const competitionId = state.competitionId;
    const running = state.running;
    const left = running ? remainingMs(running.endsAt, nowMs, serverOffsetMs) : 0;
    const latest = state.finished[0] ?? null;

    const refresh = React.useCallback(async () => {
        const next = await fetchSimulationState(competitionId);
        if (next) {
            setServerOffsetMs(Date.parse(next.serverTime) - Date.now());
            setNowMs(Date.now());
            setState(next);
        }
    }, [competitionId]);

    // Tick the countdown every second while a simulation runs.
    React.useEffect(() => {
        if (!running) return;
        const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
        return () => window.clearInterval(interval);
    }, [running]);

    // Refresh the scores now and then, and once the time is up.
    React.useEffect(() => {
        if (!running) return;
        const interval = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
        return () => window.clearInterval(interval);
    }, [running, refresh]);
    const timeUp = mounted && running !== null && left === 0;
    React.useEffect(() => {
        if (timeUp) void refresh();
    }, [timeUp, refresh]);

    const handleStart = async () => {
        setBusy('start');
        setError(false);
        try {
            await startSimulation(competitionId);
            await refresh();
            setNowMs(Date.now());
        } catch {
            setError(true);
            await refresh();
        } finally {
            setBusy(null);
        }
    };

    const handleFinish = async () => {
        if (!running) return;
        setBusy('finish');
        setError(false);
        try {
            await finishSimulation(competitionId, running.id);
            await refresh();
        } catch {
            setError(true);
        } finally {
            setBusy(null);
            setConfirmingFinish(false);
        }
    };

    const formatScore = (value: number | null) =>
        value === null
            ? t('noScore')
            : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

    const duration = formatDuration(t, state.durationMinutes);

    if (!state.eligible && !running) {
        // Only "results not final" is worth telling; other reasons hide the card.
        return state.reason === 'RESULTS_NOT_FINAL' ? (
            <aside
                className={cn(
                    'flex items-start gap-3 border border-[var(--platform-line)] bg-[var(--platform-paper-strong)] p-4 text-sm text-[var(--platform-ink-muted-strong)]',
                    className,
                )}
            >
                <Hourglass
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--platform-violet)]"
                    aria-hidden="true"
                />
                {t('notYet')}
            </aside>
        ) : null;
    }

    return (
        <section
            aria-labelledby="competition-simulation-title"
            className={cn(
                'border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 shadow-[5px_5px_0_var(--platform-line)] sm:p-6',
                running && 'border-[var(--platform-violet)]',
                className,
            )}
        >
            {running ? (
                <div className="space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h2
                                id="competition-simulation-title"
                                className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                            >
                                <Timer
                                    className="h-5 w-5 text-[var(--platform-violet)]"
                                    aria-hidden="true"
                                />
                                {t('runningTitle')}
                            </h2>
                            <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                                {t('rules')}
                            </p>
                        </div>
                        <div className="shrink-0 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-4 py-2 text-end">
                            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                                {t('timeLeft')}
                            </p>
                            <p
                                className="font-mono text-2xl font-bold tabular-nums text-[var(--platform-violet)]"
                                role="timer"
                                aria-live="off"
                            >
                                {!mounted ? '–:––' : timeUp ? '0:00' : formatCountdown(left)}
                            </p>
                        </div>
                    </div>
                    {timeUp && (
                        <p
                            className="text-sm font-semibold text-[var(--platform-ink)]"
                            role="status"
                        >
                            {t('timeUp')}
                        </p>
                    )}
                    <SimulationProblemsTable
                        attempt={running}
                        locale={locale}
                        formatScore={formatScore}
                        showOfficial={false}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                        {confirmingFinish ? (
                            <>
                                <p className="text-sm font-semibold text-[var(--platform-ink)]">
                                    {t('finishConfirm')}
                                </p>
                                <Button
                                    type="button"
                                    onClick={handleFinish}
                                    disabled={busy !== null}
                                    className="min-h-11 rounded-none bg-[var(--platform-coral)] px-4 font-bold text-[var(--platform-on-accent)] hover:bg-[color-mix(in_oklab,var(--platform-coral)_88%,var(--platform-ink))]"
                                >
                                    {busy === 'finish' && (
                                        <Loader2
                                            className="h-4 w-4 animate-spin"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {busy === 'finish' ? t('finishing') : t('finishNow')}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setConfirmingFinish(false)}
                                    disabled={busy !== null}
                                    className="min-h-11 rounded-none border-[var(--platform-line-strong)]"
                                >
                                    {t('keepGoing')}
                                </Button>
                            </>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmingFinish(true)}
                                disabled={timeUp}
                                className="min-h-11 rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper)] font-semibold"
                            >
                                <Flag className="h-4 w-4" aria-hidden="true" />
                                {t('finishNow')}
                            </Button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    <div>
                        <h2
                            id="competition-simulation-title"
                            className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                        >
                            <Play
                                className="h-5 w-5 text-[var(--platform-violet)]"
                                aria-hidden="true"
                            />
                            {t('title')}
                        </h2>
                        <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {t('description', { duration, count: state.officialParticipants })}
                        </p>
                        <p className="mt-2 max-w-3xl text-xs leading-5 text-[var(--platform-ink-muted)]">
                            {t('rules')}
                        </p>
                    </div>

                    {latest && (
                        <SimulationResultBlock
                            attempt={latest}
                            locale={locale}
                            formatScore={formatScore}
                            showDate={mounted}
                        />
                    )}

                    {!signedIn ? (
                        <Link
                            href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                            rel="nofollow"
                            className="inline-flex min-h-11 items-center gap-2 bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-citron)] hover:bg-[var(--platform-violet-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                        >
                            {t('signIn')}
                        </Link>
                    ) : state.runningElsewhereCompetitionId ? (
                        <div className="space-y-2 text-sm">
                            <p className="text-[var(--platform-ink-muted-strong)]">
                                {t('runningElsewhere')}
                            </p>
                            <Link
                                href={`/competitions/${state.runningElsewhereCompetitionId}`}
                                className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline"
                            >
                                {t('goToRunning')}
                            </Link>
                        </div>
                    ) : (
                        <Button
                            type="button"
                            onClick={handleStart}
                            disabled={busy !== null}
                            className="min-h-11 rounded-none bg-[var(--platform-violet)] px-5 font-bold text-white shadow-[3px_3px_0_var(--platform-citron)] hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]"
                        >
                            {busy === 'start' ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : latest ? (
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            ) : (
                                <Play className="h-4 w-4" aria-hidden="true" />
                            )}
                            {busy === 'start' ? t('starting') : latest ? t('tryAgain') : t('start')}
                        </Button>
                    )}

                    {state.finished.length > 1 && (
                        <div>
                            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                                {t('previousAttempts')}
                            </h3>
                            <ul className="mt-2 space-y-1 text-sm text-[var(--platform-ink-muted-strong)]">
                                {state.finished.slice(1).map((attempt) => (
                                    <li key={attempt.id}>
                                        <span className="font-mono tabular-nums">
                                            {mounted
                                                ? formatDateTime(attempt.startedAt, locale)
                                                : ''}
                                        </span>
                                        {' · '}
                                        {attempt.result
                                            ? t('attemptSummary', {
                                                  score: formatScore(attempt.totalScore),
                                                  rank: attempt.result.rank,
                                                  total: attempt.result.rankedAmong,
                                              })
                                            : formatScore(attempt.totalScore)}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
            {error && (
                <p
                    className="mt-4 text-sm font-semibold text-[var(--platform-coral-strong)]"
                    role="alert"
                >
                    {t('error')}
                </p>
            )}
        </section>
    );
}

type ScoreFormatter = (value: number | null) => string;

function SimulationResultBlock({
    attempt,
    locale,
    formatScore,
    showDate,
}: {
    attempt: SimulationAttempt;
    locale: Locale;
    formatScore: ScoreFormatter;
    showDate: boolean;
}) {
    const t = useTranslations('simulation');
    const result = attempt.result;
    if (!result) return null;

    return (
        <div className="space-y-4 border-t border-[var(--platform-line)] pt-5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                <Medal className="h-4 w-4 text-[var(--platform-coral-strong)]" aria-hidden="true" />
                {t('resultTitle')}
                {showDate && <> · {formatDateTime(attempt.startedAt, locale)}</>}
            </h3>
            <div>
                <p className="text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)] sm:text-3xl">
                    {t('rank', { rank: result.rank, total: result.rankedAmong })}
                </p>
                <p className="mt-1 text-sm text-[var(--platform-ink-muted-strong)]">
                    {result.tiedWith > 0 && <>{t('tied', { count: result.tiedWith })} · </>}
                    {t('betterThan', { percent: result.betterThanPercent })}
                </p>
            </div>
            <dl className="grid grid-cols-3 border border-[var(--platform-line)] text-center">
                {[
                    { label: t('totalScore'), value: attempt.totalScore },
                    { label: t('topScore'), value: result.topScore },
                    { label: t('medianScore'), value: result.medianScore },
                ].map(({ label, value }, index) => (
                    <div
                        key={label}
                        className={cn('p-3', index > 0 && 'border-s border-[var(--platform-line)]')}
                    >
                        <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                            {label}
                        </dt>
                        <dd className="font-mono text-lg font-bold tabular-nums text-[var(--platform-ink)]">
                            {formatScore(value)}
                        </dd>
                    </div>
                ))}
            </dl>
            {attempt.pendingSubmissions > 0 && (
                <p className="text-sm text-[var(--platform-ink-muted-strong)]" role="status">
                    {t('pending', { count: attempt.pendingSubmissions })}
                </p>
            )}
            <SimulationProblemsTable
                attempt={attempt}
                locale={locale}
                formatScore={formatScore}
                showOfficial
            />
        </div>
    );
}

function SimulationProblemsTable({
    attempt,
    locale,
    formatScore,
    showOfficial,
}: {
    attempt: SimulationAttempt;
    locale: Locale;
    formatScore: ScoreFormatter;
    showOfficial: boolean;
}) {
    const t = useTranslations('simulation');
    const page = useDirection();
    const cellClass = 'border-t border-[var(--platform-line)] px-3 py-2';

    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border border-[var(--platform-line)] text-sm">
                <caption className="sr-only">{t('problemsTitle')}</caption>
                <thead className="bg-[var(--platform-paper-strong)] text-start text-xs font-bold uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                    <tr>
                        <th scope="col" className="px-3 py-2 text-start">
                            {t('problem')}
                        </th>
                        <th scope="col" className="px-3 py-2 text-end">
                            {t('yourScore')}
                        </th>
                        <th scope="col" className="px-3 py-2 text-end">
                            {t('submissions')}
                        </th>
                        {showOfficial && (
                            <th scope="col" className="px-3 py-2 text-end">
                                {t('bestOfficial')}
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {attempt.problems.map((problem) => (
                        <tr key={problem.problemId}>
                            <td className={cellClass}>
                                <Link
                                    href={`/problems/${problem.problemId}`}
                                    className="font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline"
                                >
                                    <bdi
                                        dir={textDirection(
                                            (locale !== 'ro' && problem.titleEn) || problem.title,
                                            page,
                                        )}
                                    >
                                        {(locale !== 'ro' && problem.titleEn) || problem.title}
                                    </bdi>
                                </Link>
                            </td>
                            <td className={cn(cellClass, 'text-end font-mono tabular-nums')}>
                                {formatScore(problem.score)}
                                {problem.pending > 0 && (
                                    <Loader2
                                        className="ms-2 inline h-3.5 w-3.5 animate-spin text-[var(--platform-ink-muted)]"
                                        aria-label={t('pending', { count: problem.pending })}
                                    />
                                )}
                            </td>
                            <td className={cn(cellClass, 'text-end font-mono tabular-nums')}>
                                {problem.submissionLimit
                                    ? `${problem.submissions} / ${problem.submissionLimit}`
                                    : problem.submissions}
                            </td>
                            {showOfficial && (
                                <td className={cn(cellClass, 'text-end font-mono tabular-nums')}>
                                    {formatScore(problem.officialTopScore)}
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

type DurationTranslator = (
    key: 'durationHours' | 'durationHoursMinutes' | 'durationMinutes',
    values: Record<string, number>,
) => string;

/** The original duration of the round, such as "6 ore și 5 min". */
export function formatDuration(t: DurationTranslator, totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) return t('durationMinutes', { minutes });
    return minutes === 0
        ? t('durationHours', { hours })
        : t('durationHoursMinutes', { hours, minutes });
}
