import { describe, expect, it } from 'vitest';

import { PRACTICE_VIEWS, requestedLeaderboardView } from '@/lib/leaderboard-views';

describe('the view a leaderboard address asks for', () => {
    it('is one of the boards', () => {
        for (const view of ['rating', ...PRACTICE_VIEWS]) {
            expect(requestedLeaderboardView(view)).toBe(view);
        }
        expect(requestedLeaderboardView(['season', 'points'])).toBe('season');
    });

    it('is left open otherwise', () => {
        for (const view of [undefined, '', 'all', 'RATING', []]) {
            expect(requestedLeaderboardView(view)).toBeNull();
        }
    });
});
