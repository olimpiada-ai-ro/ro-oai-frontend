import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import type { SeasonBoard } from '@/lib/season-leaderboard';
import type { GenericLeaderboardEntry } from '@/lib/types';

const mocks = vi.hoisted(() => ({ fetchSeasonBoard: vi.fn(), table: vi.fn() }));

vi.mock('@/lib/season-leaderboard', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/season-leaderboard')>()),
    fetchSeasonBoard: mocks.fetchSeasonBoard,
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
// The table has its own tests; here only what it is handed.
vi.mock('@/components/leaderboard-view', () => ({
    LeaderboardView: (props: { leaderboard: GenericLeaderboardEntry[]; isLoading: boolean }) => {
        mocks.table(props);
        return (
            <ol data-testid="table" data-loading={String(props.isLoading)}>
                {props.leaderboard.map((entry) => (
                    <li key={entry.userId}>{entry.username}</li>
                ))}
            </ol>
        );
    },
}));

import { SeasonLeaderboardSection } from '@/components/season-leaderboard-section';

function entry(userId: string, username: string, rank: number) {
    return { userId, username, rank, totalScore: 100 / rank } as GenericLeaderboardEntry;
}

function board(...entries: GenericLeaderboardEntry[]): SeasonBoard {
    return {
        season: '2026-2027',
        start: '2026-09-01T00:00:00+03:00',
        end: '2027-09-01T00:00:00+03:00',
        entries,
    };
}

function withMessages(children: React.ReactNode) {
    return (
        <NextIntlClientProvider locale="en" messages={enMessages}>
            {children}
        </NextIntlClientProvider>
    );
}

describe('a season leaderboard the server already read', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.fetchSeasonBoard.mockResolvedValue(board(entry('u-9', 'fetched', 1)));
    });
    afterEach(cleanup);

    it('shows it from the first render, without reading it again', async () => {
        render(
            withMessages(
                <SeasonLeaderboardSection
                    institutionId={2053}
                    initialBoard={board(entry('u-1', 'Poapaa', 1), entry('u-2', 'HoriaB', 2))}
                />,
            ),
        );

        expect(screen.getByRole('heading', { name: 'Season 2026–2027 leaderboard' })).toBeVisible();
        expect(screen.getByTestId('table')).toHaveAttribute('data-loading', 'false');
        expect(screen.getByText('Poapaa')).toBeInTheDocument();
        expect(mocks.table.mock.calls[0][0].isLoading).toBe(false);
        await act(async () => {});
        expect(mocks.fetchSeasonBoard).not.toHaveBeenCalled();
    });

    it('says so when nobody has points yet', async () => {
        render(
            withMessages(<SeasonLeaderboardSection institutionId={2060} initialBoard={board()} />),
        );

        expect(screen.getByText('Nobody here has points this season yet.')).toBeInTheDocument();
        await act(async () => {});
        expect(mocks.fetchSeasonBoard).not.toHaveBeenCalled();
    });

    it('takes the new board of a refreshed page', async () => {
        const { rerender } = render(
            withMessages(<SeasonLeaderboardSection institutionId={2053} initialBoard={board()} />),
        );

        rerender(
            withMessages(
                <SeasonLeaderboardSection
                    institutionId={2053}
                    initialBoard={board(entry('u-3', 'joined', 1))}
                />,
            ),
        );

        expect(screen.getByText('joined')).toBeInTheDocument();
        await act(async () => {});
        expect(mocks.fetchSeasonBoard).not.toHaveBeenCalled();
    });

    it('reads it in the browser when the server could not', async () => {
        render(withMessages(<SeasonLeaderboardSection institutionId={2053} initialBoard={null} />));

        expect(screen.getByTestId('table')).toHaveAttribute('data-loading', 'true');
        await waitFor(() => expect(screen.getByText('fetched')).toBeInTheDocument());
        expect(mocks.fetchSeasonBoard).toHaveBeenCalledWith('en', {
            institutionId: 2053,
            countyId: undefined,
        });
    });

    it("reads a county's board in the browser, as before", async () => {
        render(withMessages(<SeasonLeaderboardSection countyId={12} />));

        await waitFor(() => expect(screen.getByText('fetched')).toBeInTheDocument());
        expect(mocks.fetchSeasonBoard).toHaveBeenCalledWith('en', {
            institutionId: undefined,
            countyId: 12,
        });
    });
});
