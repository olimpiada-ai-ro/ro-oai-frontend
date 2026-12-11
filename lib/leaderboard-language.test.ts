import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchPublicApi: vi.fn() }));

vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));

import { fetchPointsLeaderboard } from '@/lib/points-leaderboard';
import { fetchRatingBoard } from '@/lib/rating';
import { fetchSeasonBoard } from '@/lib/season-leaderboard';

// People carry titles such as "IOAI 2026 Champion", which the API words in the language it
// is asked in. Without one, a page's server gets them in English.
describe('the language a leaderboard is asked in', () => {
    beforeEach(() => {
        mocks.fetchPublicApi.mockReset();
        mocks.fetchPublicApi.mockImplementation(async () =>
            Response.json({ entries: [], distribution: [], titles: [] }),
        );
    });

    const languageAsked = () =>
        new Headers(mocks.fetchPublicApi.mock.lastCall?.[1]?.headers).get('accept-language');

    it.each([
        ['the rating', () => fetchRatingBoard('ro')],
        [
            'the rating, kept for a while on the server',
            () => fetchRatingBoard('ro', { next: { revalidate: 30 } }),
        ],
        ['the points', () => fetchPointsLeaderboard('ro')],
        ["the season's points", () => fetchSeasonBoard('ro')],
        ["a school's season", () => fetchSeasonBoard('ro', { institutionId: 2060 })],
    ])('is the reader’s for %s', async (_, load) => {
        await load();
        expect(languageAsked()).toBe('ro');
    });

    it('leaves the rest of the request as it was', async () => {
        await fetchRatingBoard('ro', { next: { revalidate: 30 } });
        expect(mocks.fetchPublicApi.mock.lastCall?.[1]).toMatchObject({ next: { revalidate: 30 } });

        await fetchSeasonBoard('ro', { institutionId: 2060 });
        expect(mocks.fetchPublicApi.mock.lastCall?.[0]).toMatch(
            /\/leaderboard\/season\?institutionId=2060$/,
        );
    });
});
