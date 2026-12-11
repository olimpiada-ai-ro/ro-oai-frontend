import type { ReactNode } from 'react';

/** What a leaderboard lists, over the board itself. */
export function BoardHeading({
    title,
    description,
    count,
}: {
    title: ReactNode;
    description: ReactNode;
    count?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
                <h2 className="text-xl font-semibold tracking-[-0.025em] text-[var(--platform-ink)] sm:text-2xl">
                    {title}
                </h2>
                <p className="mt-1 max-w-[62ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                    {description}
                </p>
            </div>
            {count ? (
                <p className="text-sm font-semibold tabular-nums text-[var(--platform-ink-muted-strong)]">
                    {count}
                </p>
            ) : null}
        </div>
    );
}
