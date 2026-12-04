'use client';

import { useTranslations } from 'next-intl';

import { ratingTierOf, type RatingTier } from '@/lib/rating';
import { cn } from '@/lib/utils';

export const RATING_TIER_CLASSES: Record<RatingTier, string> = {
    PERCEPTRON:
        'border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] text-[var(--platform-ink-muted-strong)]',
    NETWORK:
        'border-emerald-700/30 bg-emerald-100 text-emerald-950 dark:bg-emerald-400/15 dark:text-emerald-100',
    ENSEMBLE: 'border-sky-700/30 bg-sky-100 text-sky-950 dark:bg-sky-400/15 dark:text-sky-100',
    TRANSFORMER:
        'border-[var(--platform-violet)] bg-[color-mix(in_oklch,var(--platform-violet)_14%,var(--platform-paper))] text-[var(--platform-ink)]',
    SINGULARITY:
        'border-[var(--platform-ink)] bg-[var(--platform-citron)] text-[var(--platform-on-accent)]',
};

/**
 * A rating with its tier (task T-11), such as "1042 Ansamblu"; with `showRating` off, the
 * tier alone, for a place that already shows the number.
 */
export function RatingBadge({
    rating,
    tier,
    showTier = true,
    showRating = true,
    className,
}: {
    rating: number;
    tier?: RatingTier | null;
    showTier?: boolean;
    showRating?: boolean;
    className?: string;
}) {
    const t = useTranslations('rating');
    const resolved = tier ?? ratingTierOf(rating);
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 border px-2 py-0.5 text-xs font-bold tabular-nums',
                RATING_TIER_CLASSES[resolved],
                className,
            )}
            title={t(`tiers.${resolved}`)}
        >
            {showRating ? <span>{rating}</span> : null}
            {showTier ? (
                <span className="font-semibold">{t(`tiers.${resolved}`)}</span>
            ) : (
                <span className="sr-only">{t(`tiers.${resolved}`)}</span>
            )}
        </span>
    );
}
