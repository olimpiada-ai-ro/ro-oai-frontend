import { CheckCircle2, Clock3, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { splitTypicalMinutes } from '@/lib/problem-catalog';
import type { ProblemProgressStatus, ProblemStats } from '@/lib/types';
import { cn } from '@/lib/utils';

/** A translator for the `problems.stats` namespace. */
type StatsTranslator = (
    key: 'minutes' | 'hours' | 'hoursMinutes',
    values: Record<string, number>,
) => string;

export function formatTypicalTime(t: StatsTranslator, typicalMinutes: number): string {
    const { hours, minutes } = splitTypicalMinutes(typicalMinutes);
    if (hours === 0) {
        return t('minutes', { minutes });
    }
    return minutes === 0 ? t('hours', { hours }) : t('hoursMinutes', { hours, minutes });
}

type ProblemStatsLineProps = {
    stats: ProblemStats;
    id?: string;
    className?: string;
};

/**
 * One line of solve statistics (task T-09): how many students tried the problem, how many
 * reached 100 points, and the typical time it took them.
 */
export function ProblemStatsLine({ stats, id, className }: ProblemStatsLineProps) {
    const t = useTranslations('problems.stats');

    if (stats.attemptedCount === 0) {
        return (
            <p id={id} className={cn('flex items-center gap-1.5', className)}>
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t('noAttempts')}
            </p>
        );
    }

    const typical =
        stats.typicalSolveMinutes === null ? null : formatTypicalTime(t, stats.typicalSolveMinutes);

    return (
        <p
            id={id}
            className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}
            aria-label={[
                t('attempted', { count: stats.attemptedCount }),
                t('solved', { count: stats.solvedCount }),
                typical ? t('typicalLabel', { time: typical }) : null,
            ]
                .filter(Boolean)
                .join(', ')}
        >
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                <Users className="h-3.5 w-3.5 shrink-0" />
                {t('attempted', { count: stats.attemptedCount })}
            </span>
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {t('solved', { count: stats.solvedCount })}
            </span>
            {typical && (
                <span
                    className="inline-flex items-center gap-1.5"
                    title={t('typicalLabel', { time: typical })}
                    aria-hidden="true"
                >
                    <Clock3 className="h-3.5 w-3.5 shrink-0" />
                    {t('typical', { time: typical })}
                </span>
            )}
        </p>
    );
}

const statusStyles: Record<Exclude<ProblemProgressStatus, 'UNATTEMPTED'>, string> = {
    SOLVED: 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-emerald-950',
    IMPROVABLE: 'bg-amber-200 text-amber-950 dark:bg-amber-300',
    ATTEMPTED:
        'border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] text-[var(--platform-ink)]',
};

/** The student's progress on a problem, shown only once they have submitted. */
export function ProblemStatusBadge({
    status,
    className,
}: {
    status?: ProblemProgressStatus;
    className?: string;
}) {
    const t = useTranslations('problems.progressStatus');
    if (!status || status === 'UNATTEMPTED') {
        return null;
    }
    return (
        <span
            className={cn(
                'inline-flex min-h-7 items-center rounded-md px-2.5 text-xs font-bold',
                statusStyles[status],
                className,
            )}
        >
            {t(status)}
        </span>
    );
}

/**
 * Solve statistics as a row of facts for the problem page (task T-09).
 */
export function ProblemStatsPanel({
    stats,
    className,
}: {
    stats: ProblemStats;
    className?: string;
}) {
    const t = useTranslations('problems.stats');
    const number = new Intl.NumberFormat(useLocale());
    const typical =
        stats.typicalSolveMinutes === null ? null : formatTypicalTime(t, stats.typicalSolveMinutes);
    const facts = [
        { label: t('attemptedTitle'), value: number.format(stats.attemptedCount), icon: Users },
        { label: t('solvedTitle'), value: number.format(stats.solvedCount), icon: CheckCircle2 },
        {
            label: t('typicalTitle'),
            value: typical ? t('typical', { time: typical }) : null,
            icon: Clock3,
        },
    ];

    return (
        <section
            aria-label={t('label')}
            className={cn(
                'grid border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] sm:grid-cols-3',
                className,
            )}
        >
            {facts.map(({ label, value, icon: Icon }, index) => (
                <div
                    key={label}
                    className={cn(
                        'flex items-start gap-3 p-3',
                        index > 0 &&
                            'border-t border-[var(--platform-line)] sm:border-s sm:border-t-0',
                    )}
                >
                    <Icon
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--platform-violet)]"
                        aria-hidden="true"
                    />
                    <div className="min-w-0">
                        <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                            {label}
                        </p>
                        {value ? (
                            <p className="font-mono text-lg font-bold tabular-nums text-[var(--platform-ink)]">
                                {value}
                            </p>
                        ) : (
                            <p className="text-sm text-[var(--platform-ink-muted)]">
                                {t('typicalUnknown')}
                            </p>
                        )}
                        {index === 2 && value && (
                            <p className="mt-0.5 text-xs leading-5 text-[var(--platform-ink-muted)]">
                                {t('typicalHelp')}
                            </p>
                        )}
                    </div>
                </div>
            ))}
        </section>
    );
}
