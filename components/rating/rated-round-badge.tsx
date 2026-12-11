'use client';

import { Gauge } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/**
 * Says that a round counts for the rating (task RT-06), and that it counts half when it
 * is a casual one. Shown before, during and after the round.
 */
export function RatedRoundBadge({
    weight,
    size = 'sm',
    className,
}: {
    /** 1 for a full round, less for a casual one. */
    weight: number;
    size?: 'sm' | 'md';
    className?: string;
}) {
    const t = useTranslations('rating.round');
    const half = weight < 1;
    return (
        <Badge
            variant="outline"
            className={cn(
                'whitespace-nowrap rounded-none border-[color-mix(in_oklch,var(--platform-violet)_35%,transparent)] bg-[color-mix(in_oklch,var(--platform-violet)_10%,var(--platform-paper))] font-semibold text-[var(--platform-ink)]',
                size === 'sm' ? 'min-h-7 px-2.5 text-xs' : 'min-h-8 px-3 text-sm',
                className,
            )}
            title={t(half ? 'ratedHalfHint' : 'ratedHint')}
        >
            <Gauge
                className={cn('me-1.5 shrink-0', size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4')}
                aria-hidden="true"
            />
            {t(half ? 'ratedHalf' : 'rated')}
        </Badge>
    );
}
