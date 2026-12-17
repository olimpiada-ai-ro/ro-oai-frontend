import { Award, Crown, Medal } from 'lucide-react';

import { cn } from '@/lib/utils';

/** A place on a leaderboard, with a mark of its own for the first three. */
export function RankMark({ rank }: { rank: number }) {
    const Icon = rank === 1 ? Crown : rank === 2 ? Medal : rank === 3 ? Award : null;

    return (
        <span
            className={cn(
                'inline-flex min-h-8 min-w-8 items-center justify-center gap-1 px-2 text-xs font-bold tabular-nums',
                rank === 1 && 'bg-[var(--platform-citron)] text-[var(--platform-on-accent)]',
                rank === 2 &&
                    'bg-muted text-foreground bg-[var(--platform-paper-strong)] text-[var(--platform-ink)]',
                rank === 3 &&
                    'bg-[color-mix(in_oklch,var(--platform-coral)_22%,transparent)] text-[var(--platform-ink)]',
                rank > 3 &&
                    'border border-border text-muted-foreground border-[var(--platform-line)] text-[var(--platform-ink-muted-strong)]',
            )}
        >
            {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            <span>#{rank}</span>
        </span>
    );
}
