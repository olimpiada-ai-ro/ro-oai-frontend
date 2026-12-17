import { Dumbbell, Gauge } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * The two ways to grow on the platform (task RT-10): competing, which the rating and its
 * title measure, and practising, which the points, the XP and the level measure.
 */
export type Track = 'competition' | 'practice';

/** A track's mark, the same wherever the track is named. */
export function TrackIcon({ track, className }: { track: Track; className?: string }) {
    const Icon = track === 'competition' ? Gauge : Dumbbell;
    return (
        <span
            className={cn(
                'grid size-10 shrink-0 place-items-center',
                track === 'competition'
                    ? 'bg-[var(--platform-violet)] text-white dark:text-[var(--platform-on-accent)]'
                    : 'bg-[var(--platform-citron)] text-[var(--platform-on-accent)]',
                className,
            )}
            aria-hidden="true"
        >
            <Icon className="size-5" />
        </span>
    );
}
