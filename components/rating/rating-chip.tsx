import { RatingMarks } from '@/components/rating/rating-marks';
import { ratingTitleColor, ratingTitleOf, type RatingTitle } from '@/lib/rating';
import { cn } from '@/lib/utils';

/**
 * A rating with its title's mark (task RT-02), such as "◆ 1643", or a title by name. It
 * takes its texts as props, so it renders on the server too; `RatingBadge` wraps it for
 * client components that translate by themselves.
 *
 * The text stays in the page's ink and the mark carries the colour, which keeps every
 * title readable on light and dark paper. A Grandmaster's chip is filled.
 */
export function RatingChip({
    rating,
    title,
    titleName,
    showRating = true,
    showName = false,
    size = 'sm',
    className,
}: {
    rating?: number | null;
    /** The title to draw; worked out from the rating when left out. */
    title?: RatingTitle | null;
    /** The title's translated name: shown with `showName`, read out otherwise. */
    titleName: string;
    showRating?: boolean;
    showName?: boolean;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}) {
    const resolved = title ?? (rating != null ? ratingTitleOf(rating) : 'NOVICE');
    const top = resolved === 'GRANDMASTER';
    return (
        <span
            className={cn(
                'inline-flex max-w-full items-center whitespace-nowrap border font-bold tabular-nums leading-none',
                size === 'sm' && 'gap-1.5 px-2 py-1 text-xs',
                size === 'md' && 'gap-2 px-2.5 py-1.5 text-sm',
                size === 'lg' && 'gap-2.5 px-3 py-2 text-base',
                top
                    ? 'border-[var(--platform-ink)] bg-[var(--platform-citron)] text-[var(--platform-on-accent)]'
                    : 'text-[var(--platform-ink)]',
                className,
            )}
            style={
                top
                    ? undefined
                    : {
                          borderColor: ratingTitleColor(resolved),
                          backgroundColor: `color-mix(in oklab, ${ratingTitleColor(resolved)} 14%, var(--platform-paper))`,
                      }
            }
            title={showName ? undefined : titleName}
            data-rating-title={resolved}
        >
            <RatingMarks
                title={resolved}
                size={size === 'lg' ? 13 : size === 'md' ? 11 : 10}
                color={top ? 'var(--platform-on-accent)' : undefined}
            />
            {showRating && rating != null ? <span>{rating}</span> : null}
            {showName ? (
                <span className="font-semibold">{titleName}</span>
            ) : (
                <span className="sr-only">{titleName}</span>
            )}
        </span>
    );
}
