'use client';

import { TrendingDown, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { formatRatingDelta } from '@/lib/rating';
import { cn } from '@/lib/utils';

/** A change with its direction as an icon and a sign, so colour is never the only cue. */
export function RatingDelta({ delta, className }: { delta: number; className?: string }) {
    const t = useTranslations('rating');
    const Icon = delta < 0 ? TrendingDown : TrendingUp;
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 font-semibold tabular-nums',
                delta > 0 && 'text-[var(--rating-up)]',
                delta < 0 && 'text-[var(--rating-down)]',
                delta === 0 && 'text-[var(--platform-ink-muted-strong)]',
                className,
            )}
        >
            {delta !== 0 ? <Icon className="size-3.5" aria-hidden="true" /> : null}
            {/* The sign stays in front of the number in right-to-left languages too. */}
            <bdi dir="ltr" aria-hidden="true">
                {formatRatingDelta(delta)}
            </bdi>
            <span className="sr-only">
                {delta > 0
                    ? t('deltaUp', { points: delta })
                    : delta < 0
                      ? t('deltaDown', { points: -delta })
                      : t('deltaNone')}
            </span>
        </span>
    );
}
