'use client';

import { useTranslations } from 'next-intl';

import { RatingChip } from '@/components/rating/rating-chip';
import { ratingTitleOf, type RatingTitle } from '@/lib/rating';

/**
 * `RatingChip` for client components: it translates the title's name by itself. With
 * `showRating` off it shows the title alone, for a place that already has the number.
 */
export function RatingBadge({
    rating,
    title,
    showTitle = false,
    showRating = true,
    size,
    className,
}: {
    rating: number;
    title?: RatingTitle | null;
    showTitle?: boolean;
    showRating?: boolean;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}) {
    const t = useTranslations('rating');
    const resolved = title ?? ratingTitleOf(rating);
    return (
        <RatingChip
            rating={rating}
            title={resolved}
            titleName={t(`titles.${resolved}`)}
            showRating={showRating}
            showName={showTitle}
            size={size}
            className={className}
        />
    );
}
