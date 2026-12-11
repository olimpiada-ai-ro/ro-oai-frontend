import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import {
    ratingTitleOf,
    RATING_LADDER,
    type RatingBoard,
    type RatingBoardEntry,
} from '@/lib/rating';

const mocks = vi.hoisted(() => ({
    fetchRatingBoard: vi.fn(),
    session: null as { id: string } | null,
}));

vi.mock('@/lib/rating', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rating')>()),
    fetchRatingBoard: mocks.fetchRatingBoard,
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: mocks.session }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/components/country-flag', () => ({ CountryFlag: () => null }));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { RatingBoardView } from '@/components/rating/rating-board-view';

function entry(place: number, rating: number, over: Partial<RatingBoardEntry> = {}) {
    return {
        place,
        userId: `user-${place}`,
        username: `elev-${place}`,
        avatar: null,
        avatarInitials: 'E',
        country: null,
        level: 3,
        identityPresentation: null,
        rating,
        title: ratingTitleOf(rating),
        contests: 4,
        lastDelta: 12,
        peak: rating + 20,
        ...over,
    } satisfies RatingBoardEntry;
}

function board(entries: RatingBoardEntry[]): RatingBoard {
    const bins = new Map<number, number>();
    for (const { rating } of entries) {
        const from = Math.floor(rating / 100) * 100;
        bins.set(from, (bins.get(from) ?? 0) + 1);
    }
    return {
        ratedStudents: entries.length,
        entries,
        distribution: [...bins].sort(([a], [b]) => a - b).map(([from, count]) => ({ from, count })),
        titles: RATING_LADDER.map(({ title, min }) => ({
            title,
            from: min ?? 0,
            count: entries.filter((row) => row.title === title).length,
        })),
        nextRound: null,
    };
}

const few = board([
    entry(1, 2259),
    entry(2, 1643, { lastDelta: -18 }),
    entry(3, 1294, { contests: 1, lastDelta: 294 }),
]);

function renderBoard(initialBoard?: RatingBoard) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <RatingBoardView initialBoard={initialBoard} />
        </NextIntlClientProvider>,
    );
}

const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

describe('RatingBoardView', () => {
    beforeEach(() => {
        mocks.fetchRatingBoard.mockReset();
        mocks.session = null;
    });

    it('loads the board and lists the participants by rating', async () => {
        mocks.fetchRatingBoard.mockResolvedValue(few);
        renderBoard();

        expect(await screen.findByText('3 participanți cu rating')).toBeInTheDocument();
        expect(mocks.fetchRatingBoard).toHaveBeenCalledExactlyOnceWith('ro');
        expect(rows()).toHaveLength(3);
        expect(rows()[0]).toHaveTextContent('#1');
        expect(rows()[0]).toHaveTextContent('elev-1');
        expect(rows()[0]).toHaveTextContent('2259');
        expect(rows()[0]).toHaveTextContent('Maestru');
        expect(rows()[1]).toHaveTextContent('−18');
        // One rated round so far: its result is a first rating, not a gain.
        expect(rows()[2]).toHaveTextContent('primul rating');
        expect(rows()[2]).not.toHaveTextContent('+294');
        expect(within(rows()[0]).getByRole('link')).toHaveAttribute(
            'href',
            expect.stringContaining('/profile/'),
        );
        // The level keeps its own column, beside the rating.
        expect(within(rows()[0]).getAllByRole('cell').at(-1)).toHaveTextContent('3');
    });

    it('puts the first three on a podium, once there are three', () => {
        const podium = () =>
            screen.queryByRole('list', { name: roMessages.leaderboard.topPodium, hidden: true });
        const { unmount } = renderBoard(few);
        const places = within(podium() as HTMLElement).getAllByRole('listitem');
        expect(places.map((place) => place.textContent)).toEqual([
            expect.stringMatching(/#1.*Maestru.*elev-1.*2259.*Maxim 2279 · Runde 4/),
            expect.stringMatching(/#2.*Specialist.*elev-2.*1643/),
            expect.stringMatching(/#3.*Ucenic.*elev-3.*1294/),
        ]);
        unmount();

        renderBoard(board([entry(1, 1500), entry(2, 1400)]));
        expect(podium()).not.toBeInTheDocument();
        expect(rows()).toHaveLength(2);
    });

    it('invites to the next rated round, when there is one', () => {
        const { unmount } = renderBoard(few);
        expect(screen.queryByRole('link', { name: 'Vezi runda' })).not.toBeInTheDocument();
        unmount();

        renderBoard({
            ...few,
            nextRound: {
                competitionId: 38,
                name: 'Runda de iarnă',
                nameEn: null,
                start: '2126-12-13T22:00:00Z',
                end: '2126-12-20T21:59:59Z',
                weight: 1,
            },
        });
        expect(screen.getByRole('link', { name: 'Vezi runda' })).toHaveAttribute(
            'href',
            '/competitions/38',
        );
    });

    it('counts the titles only in the chart, for who points at one', () => {
        renderBoard(few);

        expect(screen.queryByRole('heading', { name: /titlu/i })).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /^Specialist, 1600–1799: 1 participant/ }),
        ).toBeInTheDocument();
        // A visitor is not on it.
        expect(screen.queryByText(/^Tu ·/)).not.toBeInTheDocument();
    });

    it('marks the reader, in the table and in the spread', () => {
        mocks.session = { id: 'user-2' };
        renderBoard(few);

        expect(rows()[1]).toHaveAttribute('aria-current', 'true');
        expect(within(rows()[1]).getByText('tu')).toBeInTheDocument();
        expect(rows()[0]).not.toHaveAttribute('aria-current');
        expect(screen.getByText('Tu · 1643')).toBeInTheDocument();
    });

    it('keeps the reader in view further down, and shows more on request', async () => {
        const user = userEvent.setup();
        mocks.session = { id: 'user-140' };
        renderBoard(board(Array.from({ length: 150 }, (_, i) => entry(i + 1, 2200 - i * 10))));

        expect(rows()).toHaveLength(101);
        expect(rows()[100]).toHaveTextContent('elev-140');

        await user.click(screen.getByRole('button', { name: roMessages.problems.loadMore }));
        expect(rows()).toHaveLength(150);
        expect(rows().filter((row) => row.getAttribute('aria-current') === 'true')).toHaveLength(1);
        expect(
            screen.queryByRole('button', { name: roMessages.problems.loadMore }),
        ).not.toBeInTheDocument();
    });

    it('offers another try when the board cannot be loaded', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const user = userEvent.setup();
        mocks.fetchRatingBoard.mockRejectedValueOnce(new Error('503'));
        mocks.fetchRatingBoard.mockResolvedValueOnce(few);
        renderBoard();

        await user.click(await screen.findByRole('button', { name: roMessages.common.retry }));
        expect(await screen.findByText('3 participanți cu rating')).toBeInTheDocument();
    });

    it('says when nobody has a rating yet', () => {
        renderBoard(board([]));
        expect(screen.getByText('Nimeni nu are încă rating')).toBeInTheDocument();
    });
});
