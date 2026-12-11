import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { LeaderboardPageView, PracticeView } from '@/lib/leaderboard-views';
import type { RatingBoard } from '@/lib/rating';

const mocks = vi.hoisted(() => ({
    session: null as { id: string } | null,
    fetchUserLevel: vi.fn(),
    track: vi.fn(),
}));

vi.mock('next-auth/react', () => ({ useSession: () => ({ data: mocks.session }) }));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: mocks.track }),
}));
vi.mock('@/lib/level/api', () => ({ fetchUserLevel: mocks.fetchUserLevel }));
// The boards have their own tests; here only which one is in view matters.
vi.mock('@/components/rating/rating-board-view', () => ({
    RatingBoardView: ({ initialBoard }: { initialBoard?: RatingBoard }) => (
        <div data-testid="rating">{initialBoard?.entries.length ?? 'loads itself'}</div>
    ),
}));
vi.mock('@/components/tabbed-leaderboard-view', () => ({
    TabbedLeaderboardView: (props: {
        initialUserLeaderboard: unknown[] | null;
        initialView: string;
        onViewChange: (view: PracticeView) => void;
    }) => (
        <div data-testid="practice">
            {props.initialView} {props.initialUserLeaderboard?.length ?? 'loads itself'}
            <button type="button" onClick={() => props.onViewChange('season')}>
                season
            </button>
        </div>
    ),
}));

import { LeaderboardsView } from '@/components/leaderboards-view';

const board: RatingBoard = {
    ratedStudents: 1,
    entries: [
        {
            place: 1,
            userId: 'ana',
            username: 'ana',
            avatar: null,
            avatarInitials: 'A',
            country: null,
            level: 7,
            identityPresentation: null,
            rating: 1643,
            title: 'SPECIALIST',
            contests: 3,
            lastDelta: 12,
            peak: 1650,
        },
    ],
    distribution: [{ from: 1600, count: 1 }],
    titles: [],
    nextRound: null,
};

function renderView(view: LeaderboardPageView = 'rating') {
    window.history.replaceState(
        null,
        '',
        `/ro/leaderboard${view === 'rating' ? '' : `?view=${view}`}`,
    );
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <LeaderboardsView
                initialView={view}
                initialBoard={view === 'rating' ? board : null}
                initialPoints={null}
            />
        </NextIntlClientProvider>,
    );
}

const track = (name: 'Competiție' | 'Antrenament') => screen.getByRole('tab', { name });

describe('LeaderboardsView', () => {
    beforeEach(() => {
        mocks.session = null;
        mocks.fetchUserLevel.mockReset();
        mocks.track.mockReset();
    });

    it('opens on the rating, the main leaderboard', () => {
        renderView();

        expect(track('Competiție')).toHaveAttribute('aria-selected', 'true');
        expect(track('Antrenament')).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByRole('tabpanel', { name: 'Competiție' })).toContainElement(
            screen.getByTestId('rating'),
        );
        expect(screen.getByTestId('rating')).toHaveTextContent('1');
        // Nothing of the points is on the page until they are asked for.
        expect(screen.queryByTestId('practice')).not.toBeInTheDocument();
        expect(mocks.track).toHaveBeenCalledWith('view', 'rating', {
            entryCount: 1,
            isCompetition: false,
        });
    });

    it('says what each track measures, and that practice leaves the rating alone', () => {
        renderView();

        expect(track('Competiție')).toHaveAccessibleDescription(
            /Rating și titlu.*doar din rundele cu rating.*urcă sau coboară/,
        );
        expect(track('Antrenament')).toHaveAccessibleDescription(
            /Puncte, XP și nivel.*probleme și realizări.*nu schimbă ratingul/,
        );
    });

    it('switches between the two, and keeps the choice in the address', async () => {
        const user = userEvent.setup();
        renderView();

        await user.click(track('Antrenament'));
        const practice = screen.getByRole('tabpanel', { name: 'Antrenament' });
        expect(practice).toHaveTextContent('Clasamentul de antrenament');
        expect(practice).toHaveTextContent('Nu schimbă ratingul.');
        expect(screen.getByTestId('practice')).toHaveTextContent('points loads itself');
        expect(screen.queryByRole('tabpanel', { name: 'Competiție' })).not.toBeInTheDocument();
        expect(window.location.search).toBe('?view=points');
        expect(mocks.track).toHaveBeenCalledWith(
            'tab_change',
            'users',
            expect.objectContaining({ selectedTab: 'practice', previousTab: 'competition' }),
        );

        await user.click(within(practice).getByRole('button', { name: 'season' }));
        expect(window.location.search).toBe('?view=season');

        await user.click(track('Competiție'));
        expect(screen.getByRole('tabpanel', { name: 'Competiție' })).toBeInTheDocument();
        expect(window.location.search).toBe('');

        // The practice board comes back as it was left.
        await user.click(track('Antrenament'));
        expect(window.location.search).toBe('?view=season');
    });

    it('opens on a practice board the address asks for', async () => {
        const user = userEvent.setup();
        renderView('countries');

        expect(track('Antrenament')).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByTestId('practice')).toHaveTextContent('countries loads itself');
        expect(screen.queryByTestId('rating')).not.toBeInTheDocument();
        expect(mocks.track).not.toHaveBeenCalledWith('view', 'rating', expect.anything());

        await user.click(track('Competiție'));
        expect(screen.getByTestId('rating')).toHaveTextContent('loads itself');
        expect(mocks.track).toHaveBeenCalledWith('view', 'rating', expect.anything());
    });

    it('moves between the tracks with the arrow keys', async () => {
        const user = userEvent.setup();
        renderView();

        await user.tab();
        expect(track('Competiție')).toHaveFocus();
        await user.keyboard('{ArrowRight}');
        expect(track('Antrenament')).toHaveFocus();
        expect(track('Antrenament')).toHaveAttribute('aria-selected', 'true');
        await user.keyboard('{Home}');
        expect(track('Competiție')).toHaveAttribute('aria-selected', 'true');
    });

    it('shows a signed-in reader where they stand, and the next step, in both', async () => {
        mocks.session = { id: 'ana' };
        mocks.fetchUserLevel.mockResolvedValue({
            level: 7,
            progress: {
                currentXpInLevel: 30,
                xpNeededForNextLevel: 110,
                percentage: 27,
                isMaxLevel: false,
            },
        });
        renderView();

        expect(track('Competiție')).toHaveTextContent('1643');
        expect(track('Competiție')).toHaveTextContent('Încă 157 de puncte până la Expert');
        await waitFor(() =>
            expect(track('Antrenament')).toHaveTextContent('Nivel 7Încă 80 XP până la nivelul 8'),
        );
        expect(mocks.fetchUserLevel).toHaveBeenCalledExactlyOnceWith('ana');
    });

    it('does without a standing it cannot tell', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.session = { id: 'nou' };
        mocks.fetchUserLevel.mockRejectedValue(new Error('503'));
        renderView();

        await waitFor(() => expect(console.error).toHaveBeenCalled());
        expect(track('Competiție')).not.toHaveTextContent('puncte până la');
        expect(track('Antrenament')).not.toHaveTextContent('până la nivelul');
    });

    it('asks nothing about a visitor', () => {
        renderView();
        expect(mocks.fetchUserLevel).not.toHaveBeenCalled();
    });
});
