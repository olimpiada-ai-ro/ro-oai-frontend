import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { PracticeView } from '@/lib/leaderboard-views';
import type { GenericLeaderboardEntry } from '@/lib/types';

const mocks = vi.hoisted(() => ({
    fetchSeasonBoard: vi.fn(),
    fetchPointsLeaderboard: vi.fn(),
    fetchPublicApi: vi.fn(),
    getCountryRankings: vi.fn(),
    track: vi.fn(),
}));

vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: mocks.track }),
}));
vi.mock('@/lib/season-leaderboard', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/season-leaderboard')>()),
    fetchSeasonBoard: mocks.fetchSeasonBoard,
}));
vi.mock('@/lib/points-leaderboard', () => ({
    fetchPointsLeaderboard: mocks.fetchPointsLeaderboard,
}));
vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));
vi.mock('@/lib/api', () => ({ getCountryRankings: mocks.getCountryRankings }));
// The views have their own tests; here only which one is shown, and with what, matters.
vi.mock('@/components/leaderboard-view', () => ({
    LeaderboardView: (props: {
        leaderboard: unknown[];
        isLoading?: boolean;
        error?: string | null;
        onRetry?: () => void;
    }) => (
        <div data-testid="points">
            {props.isLoading ? 'loading' : (props.error ?? props.leaderboard.length)}
            <button type="button" onClick={props.onRetry}>
                retry
            </button>
        </div>
    ),
}));
vi.mock('@/components/institution-leaderboard-view', () => ({
    InstitutionLeaderboardView: ({ rankings }: { rankings: unknown[] }) => (
        <div data-testid="institutions">{rankings.length}</div>
    ),
}));
vi.mock('@/components/country-rankings-view', () => ({
    CountryRankingsView: ({ rankings }: { rankings: unknown[] }) => (
        <div data-testid="countries">{rankings.length}</div>
    ),
}));

import { TabbedLeaderboardView } from '@/components/tabbed-leaderboard-view';

const entries: GenericLeaderboardEntry[] = [
    { rank: 1, userId: 'ana', username: 'ana', totalScore: 100, solvedCount: 1, averageScore: 100 },
];

function renderView({
    points = entries,
    view,
    onViewChange,
}: {
    points?: GenericLeaderboardEntry[] | null;
    view?: PracticeView;
    onViewChange?: (view: PracticeView) => void;
} = {}) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <TabbedLeaderboardView
                initialUserLeaderboard={points}
                initialView={view}
                onViewChange={onViewChange}
            />
        </NextIntlClientProvider>,
    );
}

const radio = (name: RegExp) => screen.getByRole('radio', { name });
const tab = (name: string) => screen.getByRole('tab', { name });

describe('TabbedLeaderboardView', () => {
    beforeEach(() => {
        for (const mock of Object.values(mocks)) mock.mockReset();
        mocks.fetchSeasonBoard.mockResolvedValue({ season: '2026-2027', entries: [] });
        mocks.fetchPointsLeaderboard.mockResolvedValue(entries);
        mocks.fetchPublicApi.mockResolvedValue({ ok: true, json: async () => [{}, {}] });
        mocks.getCountryRankings.mockResolvedValue([{}, {}, {}]);
    });

    it('opens on the all-time points the page loaded, and asks for nothing', () => {
        renderView();
        expect(screen.getByTestId('points')).toHaveTextContent('1');
        expect(radio(/Din totdeauna/)).toBeChecked();
        expect(screen.queryByRole('radio', { name: /Rating/ })).not.toBeInTheDocument();
        expect(mocks.fetchPointsLeaderboard).not.toHaveBeenCalled();
        expect(mocks.fetchSeasonBoard).not.toHaveBeenCalled();
    });

    it('loads the points when the page did not, and again after a failure', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.fetchPointsLeaderboard.mockRejectedValueOnce(new Error('503'));
        const user = userEvent.setup();
        renderView({ points: null });

        expect(screen.getByTestId('points')).toHaveTextContent('loading');
        await waitFor(() =>
            expect(screen.getByTestId('points')).toHaveTextContent(roMessages.rankings.loadError),
        );
        await user.click(screen.getByRole('button', { name: 'retry' }));
        await waitFor(() => expect(screen.getByTestId('points')).toHaveTextContent('1'));
        expect(mocks.fetchPointsLeaderboard).toHaveBeenCalledTimes(2);
    });

    it('opens on the board it is given, loading only that one', async () => {
        const season = renderView({ points: null, view: 'season' });
        expect(radio(/Sezonul/)).toBeChecked();
        await waitFor(() => expect(mocks.fetchSeasonBoard).toHaveBeenCalledExactlyOnceWith('ro'));
        expect(mocks.fetchPointsLeaderboard).not.toHaveBeenCalled();
        season.unmount();

        const countries = renderView({ points: null, view: 'countries' });
        await waitFor(() => expect(screen.getByTestId('countries')).toHaveTextContent('3'));
        countries.unmount();

        renderView({ points: null, view: 'institutions' });
        await waitFor(() => expect(screen.getByTestId('institutions')).toHaveTextContent('2'));
        expect(mocks.fetchPointsLeaderboard).not.toHaveBeenCalled();
    });

    it('says which board is in view, and loads each once', async () => {
        const onViewChange = vi.fn();
        const user = userEvent.setup();
        renderView({ onViewChange });

        await user.click(radio(/Sezonul/));
        await user.click(tab(roMessages.leaderboard.tabs.institutionsAriaLabel));
        await user.click(tab(roMessages.leaderboard.tabs.countriesAriaLabel));
        // Back on the participants, the season is still the one chosen.
        await user.click(tab(roMessages.leaderboard.tabs.usersAriaLabel));
        await user.click(radio(/Din totdeauna/));
        await user.click(tab(roMessages.leaderboard.tabs.institutionsAriaLabel));

        expect(onViewChange.mock.calls.map(([view]) => view)).toEqual([
            'season',
            'institutions',
            'countries',
            'season',
            'points',
            'institutions',
        ]);
        expect(mocks.fetchSeasonBoard).toHaveBeenCalledOnce();
        expect(mocks.fetchPublicApi).toHaveBeenCalledOnce();
        expect(mocks.getCountryRankings).toHaveBeenCalledOnce();
    });
});
