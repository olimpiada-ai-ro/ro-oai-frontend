import { ArrowRight, Layers } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import {
    localizeProblemSet,
    solvedPercent,
    type ProblemSetProgress,
    type ProblemSetSummary,
} from '@/lib/problem-sets';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

type ProblemSetProgressBarProps = {
    progress: ProblemSetProgress;
    title: string;
    className?: string;
};

/** How many of a set's problems the student solved with 100 points (task T-06). */
export async function ProblemSetProgressBar({
    progress,
    title,
    className,
}: ProblemSetProgressBarProps) {
    const t = await getTranslations('problemSets');
    const percent = solvedPercent(progress);

    return (
        <div className={cn('space-y-1.5', className)}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs font-semibold text-[var(--platform-ink-muted-strong)]">
                <span>
                    {t('progress', { solved: progress.solved, total: progress.total })}
                    {progress.improvable > 0 && (
                        <span className="font-medium text-[var(--platform-ink-muted)]">
                            {' · '}
                            {t('improvable', { count: progress.improvable })}
                        </span>
                    )}
                </span>
                <span className="font-mono tabular-nums">{percent}%</span>
            </div>
            <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.solved}
                aria-label={t('progressLabel', {
                    title,
                    solved: progress.solved,
                    total: progress.total,
                })}
                className="h-2.5 w-full overflow-hidden bg-[var(--platform-line)]"
            >
                <div
                    className="h-full bg-[var(--platform-violet)] transition-[width] duration-300"
                    style={{ width: `${percent}%` }}
                />
            </div>
        </div>
    );
}

type ProblemSetCardProps = {
    set: ProblemSetSummary;
    locale: string;
    /** Signed-out visitors see the size of the set instead of their progress. */
    signedIn: boolean;
    compact?: boolean;
};

export async function ProblemSetCard({
    set,
    locale,
    signedIn,
    compact = false,
}: ProblemSetCardProps) {
    const t = await getTranslations('problemSets');
    const { title, description } = localizeProblemSet(set, locale);
    const page = getLocaleDirection(locale as Locale);

    return (
        <Link
            href={`/problem-sets/${set.slug}`}
            className={cn(
                'group flex h-full flex-col gap-3 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 text-[var(--platform-ink)] shadow-[5px_5px_0_var(--platform-line)] transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-[var(--platform-violet)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2',
                compact && 'p-4 shadow-none',
            )}
        >
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                <Layers className="h-3.5 w-3.5 text-[var(--platform-violet)]" aria-hidden="true" />
                {t('problemCount', { count: set.progress.total })}
            </span>
            <span
                dir={textDirection(title, page)}
                className={cn(
                    'text-pretty font-semibold leading-snug tracking-[-0.02em] group-hover:text-[var(--platform-violet)]',
                    compact ? 'text-base' : 'text-xl',
                )}
            >
                {title}
            </span>
            {description && (
                <span
                    dir={textDirection(description, page)}
                    className={cn(
                        'text-pretty text-sm leading-6 text-[var(--platform-ink-muted)]',
                        compact && 'line-clamp-2',
                    )}
                >
                    {description}
                </span>
            )}
            <div className="mt-auto pt-2">
                {signedIn ? (
                    <ProblemSetProgressBar progress={set.progress} title={title} />
                ) : (
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--platform-violet)]">
                        {t('open')}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </span>
                )}
            </div>
        </Link>
    );
}
