import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { RatingBoard } from '@/lib/rating';

const mocks = vi.hoisted(() => ({
    fetchRatingBoard: vi.fn(),
    fetchPointsLeaderboard: vi.fn(),
    generateItemListSchema: vi.fn((..._args: unknown[]) => ({})),
    view: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async (namespace: 'leaderboard') =>
        createTranslator({ locale: 'ro', messages: roMessages, namespace }),
    ),
}));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'ro' }));
// The page itself, without the messages it sends the browser.
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: string[], Page: unknown) => Page }));
vi.mock('@/lib/rating', () => ({ fetchRatingBoard: mocks.fetchRatingBoard }));
vi.mock('@/lib/points-leaderboard', () => ({
    fetchPointsLeaderboard: mocks.fetchPointsLeaderboard,
}));
vi.mock('@/lib/seo/page-metadata', () => ({ generateLeaderboardMetadata: vi.fn() }));
vi.mock('@/lib/seo/structured-data', () => ({
    generateItemListSchema: mocks.generateItemListSchema,
}));
vi.mock('@/components/structured-data', () => ({
    StructuredData: () => <div data-testid="item-list" />,
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('@/components/leaderboards-view', () => ({
    LeaderboardsView: (props: unknown) => {
        mocks.view(props);
        return <div />;
    },
}));

import LeaderboardPage from '@/app/[locale]/leaderboard/page';

const board = {
    ratedStudents: 1,
    entries: [{ place: 1, userId: 'ana', username: 'ana', avatar: null, rating: 2259 }],
    distribution: [],
    titles: [],
    nextRound: null,
} as unknown as RatingBoard;
const points = [{ rank: 1, userId: 'ion', username: 'ion', totalScore: 10681 }];

const Page = LeaderboardPage as unknown as (props: {
    searchParams: Promise<{ view?: string | string[] }>;
}) => Promise<React.ReactElement>;

async function renderPage(view?: string | string[]) {
    render(await Page({ searchParams: Promise.resolve({ view }) }));
    return mocks.view.mock.lastCall?.[0];
}

describe('the leaderboard page', () => {
    beforeEach(() => {
        for (const mock of Object.values(mocks)) mock.mockReset();
        mocks.fetchRatingBoard.mockResolvedValue(board);
        mocks.fetchPointsLeaderboard.mockResolvedValue(points);
        mocks.generateItemListSchema.mockReturnValue({});
    });

    it('opens on the rating, and lists it for search engines', async () => {
        for (const view of [undefined, 'rating', 'nonsense']) {
            expect(await renderPage(view)).toEqual({
                initialView: 'rating',
                initialBoard: board,
                initialPoints: null,
            });
        }
        // In the reader's language, as the titles people carry are worded by the API.
        expect(mocks.fetchRatingBoard).toHaveBeenLastCalledWith('ro', { next: { revalidate: 30 } });
        // The points are much larger: they are left for who asks for them.
        expect(mocks.fetchPointsLeaderboard).not.toHaveBeenCalled();
        expect(mocks.generateItemListSchema).toHaveBeenLastCalledWith(
            [
                {
                    rank: 1,
                    userId: 'ana',
                    username: 'ana',
                    avatar: undefined,
                    totalScore: 2259,
                },
            ],
            'ro',
            1,
            'rating',
        );
    });

    it('opens on the points when the address asks for them', async () => {
        expect(await renderPage('points')).toEqual({
            initialView: 'points',
            initialBoard: null,
            initialPoints: points,
        });
        expect(mocks.fetchRatingBoard).not.toHaveBeenCalled();
        expect(mocks.generateItemListSchema).toHaveBeenLastCalledWith(points, 'ro', 1);
    });

    it('leaves the other practice boards to the browser', async () => {
        for (const view of ['season', 'institutions', ['countries', 'points']]) {
            expect(await renderPage(view)).toEqual({
                initialView: Array.isArray(view) ? view[0] : view,
                initialBoard: null,
                initialPoints: null,
            });
        }
        expect(mocks.fetchRatingBoard).not.toHaveBeenCalled();
        expect(mocks.fetchPointsLeaderboard).not.toHaveBeenCalled();
    });

    it('falls back on the points when there is no rating to show', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        // A backend from before the ratings, then one where nobody has a rating yet.
        mocks.fetchRatingBoard.mockRejectedValueOnce(new Error('404'));
        mocks.fetchRatingBoard.mockResolvedValueOnce({ ...board, entries: [] });
        for (let i = 0; i < 2; i++) {
            expect(await renderPage()).toEqual({
                initialView: 'points',
                initialBoard: null,
                initialPoints: points,
            });
        }
    });

    it('still opens when nothing can be read', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.fetchRatingBoard.mockRejectedValue(new Error('503'));
        mocks.fetchPointsLeaderboard.mockRejectedValue(new Error('503'));
        expect(await renderPage()).toEqual({
            initialView: 'points',
            initialBoard: null,
            initialPoints: null,
        });
        expect(screen.queryByTestId('item-list')).not.toBeInTheDocument();
    });

    it('links directly to the rankings and community pages without opening a menu', async () => {
        await renderPage();
        for (const [name, href] of [
            [roMessages.rankings.institutionTitle, '/rankings/institutions'],
            [roMessages.rankings.countyTitle, '/rankings/counties'],
            [roMessages.navigation.institutions, '/institutions'],
            [roMessages.countries.title, '/countries'],
            [roMessages.navigation.achievements, '/achievements'],
        ]) {
            expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
        }
    });

    it('links to what sets the rating and the level apart', async () => {
        await renderPage();
        expect(
            screen.getByRole('link', { name: 'Rating sau nivel: care e diferența?' }),
        ).toHaveAttribute('href', '/rating');
    });
});
