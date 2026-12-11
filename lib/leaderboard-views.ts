/** The boards of the practice track: points from problems, over all time or this season. */
export const PRACTICE_VIEWS = ['points', 'season', 'institutions', 'countries'] as const;

export type PracticeView = (typeof PRACTICE_VIEWS)[number];

/** What the leaderboard page can show; `rating`, the main leaderboard, has no address of its own. */
export type LeaderboardPageView = 'rating' | PracticeView;

/** The view an address asks for ("?view=season"), or null when it asks for none. */
export function requestedLeaderboardView(
    requested: string | string[] | undefined,
): LeaderboardPageView | null {
    const view = Array.isArray(requested) ? requested[0] : requested;
    if (view === 'rating') return 'rating';
    return (PRACTICE_VIEWS as readonly string[]).includes(view ?? '')
        ? (view as PracticeView)
        : null;
}
