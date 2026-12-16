import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    locale: 'en',
    trackLeaderboard: vi.fn(),
    trackEvent: vi.fn(),
}));

vi.mock('next-auth/react', () => ({
    useSession: () => ({ data: { id: 'user-75' } }),
}));

vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'onest', variable: '--font-onest' }),
    Unbounded: () => ({ className: 'unbounded', variable: '--font-unbounded' }),
}));

vi.mock('next-intl', () => ({
    useLocale: () => mocks.locale,
    useTranslations:
        (namespace: string) => (key: string, values?: Record<string, number | string>) => {
            if (namespace === 'problems' && key === 'loadMore') return 'Load more';
            if (namespace === 'rankings' && key === 'resultsCount') {
                return `${values?.count ?? 0} results`;
            }
            return key;
        },
}));

vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: mocks.trackLeaderboard }),
}));

vi.mock('@/lib/analytics', () => ({
    analytics: { trackEvent: mocks.trackEvent },
    AnalyticsEvents: { LEADERBOARD_VIEW: 'leaderboard_view' },
}));

vi.mock('@/components/country-flag', () => ({
    CountryFlag: () => null,
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
}));

import { LeaderboardView } from '@/components/leaderboard-view';
import type { RoundRatingChange } from '@/lib/rating';
import type { GenericLeaderboardEntry } from '@/lib/types';
import type { IdentityPresentation } from '@/lib/identity-presentation';

const leaderboard: GenericLeaderboardEntry[] = Array.from({ length: 75 }, (_, index) => ({
    rank: index + 1,
    userId: `user-${index + 1}`,
    username: `participant-${index + 1}`,
    totalScore: 1000 - index,
    solvedCount: index,
    averageScore: 90,
}));

const identityPresentation: IdentityPresentation = {
    title: {
        id: 2026,
        code: 'IOAI_2026_GOLD',
        name: 'IOAI 2026 Champion',
        prefixEmoji: 'GOLD_MEDAL',
        color: 'GOLD',
        font: 'DISPLAY',
        effect: 'GLITTER',
    },
    usernameStyle: { color: 'GOLD', font: 'DEFAULT', effect: 'GLOW' },
};

describe('LeaderboardView progressive rendering', () => {
    beforeEach(() => {
        mocks.trackLeaderboard.mockReset();
        mocks.trackEvent.mockReset();
    });

    it('renders an initial batch, keeps the current participant visible, and reveals more', async () => {
        const user = userEvent.setup();
        render(<LeaderboardView leaderboard={leaderboard} />);

        expect(screen.queryByText('participant-51')).toBeNull();
        expect(screen.getByText('participant-75')).toBeTruthy();
        expect(screen.getByText('51 results / 75')).toBeTruthy();

        await user.click(screen.getByRole('button', { name: 'Load more' }));

        expect(screen.getByText('participant-51')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    });

    it('shows the first full batch when refreshed data replaces an empty result', () => {
        const { rerender } = render(<LeaderboardView leaderboard={[]} />);

        rerender(<LeaderboardView leaderboard={leaderboard} />);

        expect(screen.getByText('participant-50')).toBeTruthy();
        expect(screen.queryByText('participant-51')).toBeNull();
        expect(screen.getByText('51 results / 75')).toBeTruthy();
    });
});

describe('LeaderboardView identity fairness', () => {
    const decoratedEntry: GenericLeaderboardEntry = {
        rank: 1,
        userId: 'ioai-champion',
        username: 'champion',
        totalScore: 100,
        identityPresentation,
    };

    it('shows titles on the global and casual leaderboards', () => {
        const { rerender } = render(
            <LeaderboardView
                leaderboard={[decoratedEntry]}
                simple
                identitySurface="GLOBAL_LEADERBOARD"
            />,
        );

        expect(screen.getByText('IOAI 2026 Champion')).toBeInTheDocument();

        rerender(
            <LeaderboardView
                leaderboard={[decoratedEntry]}
                simple
                identitySurface="CASUAL_COMPETITION_LEADERBOARD"
            />,
        );

        expect(screen.getByText('IOAI 2026 Champion')).toBeInTheDocument();
    });

    it('suppresses titles and username effects on classic or unspecified competition leaderboards', () => {
        const { rerender } = render(
            <LeaderboardView
                leaderboard={[decoratedEntry]}
                simple
                identitySurface="RESTRICTED_COMPETITION_LEADERBOARD"
            />,
        );

        expect(screen.queryByText('IOAI 2026 Champion')).not.toBeInTheDocument();
        expect(screen.getByText('champion').parentElement).toHaveAttribute(
            'data-identity-effect',
            'NONE',
        );

        rerender(<LeaderboardView leaderboard={[decoratedEntry]} simple />);
        expect(screen.queryByText('IOAI 2026 Champion')).not.toBeInTheDocument();
    });
});

describe('LeaderboardView ordered by a metric', () => {
    const entries = leaderboard.slice(0, 2).map((entry, index) => ({ ...entry, metric: index }));

    it('names the metric and marks the column that decides', () => {
        render(
            <LeaderboardView
                leaderboard={entries}
                simple
                showMetric
                metricName="RMSE"
                metricOrder="ascending"
            />,
        );

        expect(screen.getByRole('columnheader', { name: 'RMSE' })).toHaveAttribute(
            'aria-sort',
            'ascending',
        );
        expect(screen.getByRole('columnheader', { name: 'score' })).not.toHaveAttribute(
            'aria-sort',
        );
        // On a phone only the first columns are in view.
        expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
            'rank',
            'user',
            'RMSE',
            'score',
        ]);
        expect(
            within(screen.getAllByRole('row')[2])
                .getAllByRole('cell')
                .slice(-2)
                .map((cell) => cell.textContent),
        ).toEqual(['1', '999.00']);
    });

    it('marks nothing when points decide', () => {
        render(<LeaderboardView leaderboard={entries} simple showMetric />);

        expect(screen.getByRole('columnheader', { name: 'metric' })).not.toHaveAttribute(
            'aria-sort',
        );
    });
});

describe('LeaderboardView with ratings', () => {
    const rated: GenericLeaderboardEntry[] = [
        { ...leaderboard[0], rating: 1294, ratingTitle: 'APPRENTICE' },
        { ...leaderboard[1], rating: 2259, ratingTitle: 'MASTER' },
        { ...leaderboard[2] },
        // A backend from before the titles: a rating on another scale, and no title.
        { ...leaderboard[3], rating: 874 },
    ];
    const order = () =>
        screen
            .getAllByRole('row')
            .slice(1)
            .map((row) => within(row).getByRole('link').textContent);

    it('shows a rating that comes with its title, and no other', () => {
        render(
            <LeaderboardView leaderboard={rated} identitySurface="GLOBAL_LEADERBOARD" showRating />,
        );

        const rows = screen.getAllByRole('row').slice(1);
        expect(within(rows[1]).getByText('2259').parentElement).toHaveAttribute(
            'data-rating-title',
            'MASTER',
        );
        expect(rows[3]).not.toHaveTextContent('874');
        expect(within(rows[3]).getByText('—')).toBeInTheDocument();
    });

    it('can be ordered by rating, students without one last', async () => {
        const user = userEvent.setup();
        render(
            <LeaderboardView leaderboard={rated} identitySurface="GLOBAL_LEADERBOARD" showRating />,
        );
        expect(order()).toEqual([1, 2, 3, 4].map((place) => `participant-${place}`));

        await user.click(screen.getByRole('button', { name: 'sortByRating' }));
        expect(order()).toEqual([2, 1, 3, 4].map((place) => `participant-${place}`));
    });
});

describe('LeaderboardView after a rated round', () => {
    const change = (userId: string, over: Partial<RoundRatingChange>): RoundRatingChange => ({
        userId,
        rank: 1,
        performance: 2464,
        ratingBefore: 1899,
        ratingAfter: 2101,
        delta: 202,
        titleBefore: 'EXPERT',
        titleAfter: 'CANDIDATE_MASTER',
        ...over,
    });
    const changes = new Map(
        [
            change('user-1', {}),
            change('user-2', {
                performance: 1500,
                ratingBefore: 1860,
                ratingAfter: 1842,
                delta: -18,
                titleAfter: 'EXPERT',
            }),
            change('user-3', {
                ratingBefore: null,
                ratingAfter: 1276,
                delta: 276,
                titleBefore: null,
            }),
        ].map((entry) => [entry.userId, entry]),
    );

    it('adds everyone’s performance and rating change', () => {
        render(
            <LeaderboardView
                leaderboard={leaderboard.slice(0, 4)}
                simple
                ratingChanges={changes}
            />,
        );

        expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(
            expect.arrayContaining(['round.colPerformance', 'round.colChange']),
        );
        const cells = screen
            .getAllByRole('row')
            .slice(1)
            .map((row) =>
                within(row)
                    .getAllByRole('cell')
                    .slice(-2)
                    .map((cell) => cell.textContent),
            );
        expect(cells[0][0]).toBe('2464');
        expect(cells[0][1]).toContain('+202');
        expect(cells[0][1]).toContain('2101');
        expect(cells[0][1]).toContain('round.newTitle');
        expect(cells[1][1]).toContain('−18');
        expect(cells[1][1]).not.toContain('round.newTitle');
        // A first rating is a starting point, not a gain.
        expect(cells[2][1]).toContain('round.firstRating');
        expect(cells[2][1]).not.toContain('+276');
        // A participant the round did not rate, such as a disqualified one.
        expect(cells[3]).toEqual(['—', '—']);
    });

    it('stays as it was without changes', () => {
        render(
            <LeaderboardView
                leaderboard={leaderboard.slice(0, 2)}
                simple
                ratingChanges={new Map()}
            />,
        );
        expect(screen.queryByText('round.colChange')).not.toBeInTheDocument();
    });
});

describe('LeaderboardView dates', () => {
    afterEach(() => {
        mocks.locale = 'en';
    });

    /** The date and the time of the only result on a board that says when it was reached. */
    const attained = (locale: string) => {
        mocks.locale = locale;
        render(
            <LeaderboardView
                leaderboard={[
                    {
                        ...leaderboard[0],
                        attainedAt: new Date(2026, 11, 11, 17, 40).toISOString(),
                    },
                ]}
                simple
                showAttainedAt
            />,
        );
        return [...screen.getAllByRole('cell').at(-1)!.children] as HTMLElement[];
    };

    it.each([
        ['ro', '11.12.2026', '17:40'],
        ['en', '12/11/26', '5:40 PM'],
        ['de', '11.12.26', '17:40'],
        ['ka', '11.12.26', '17:40'],
        ['ar', '11/12/2026', '5:40 م'],
    ])('are written the way %s readers write them', (locale, date, time) => {
        const texts = attained(locale).map((line) =>
            line.textContent!.replace(/\p{Cf}/gu, '').replace(/\s/gu, ' '),
        );
        expect(texts).toEqual([date, time]);
    });

    it('run in their own direction, and a date with spaces stays on one line', () => {
        const [date, time] = attained('ar');
        expect(date.querySelector('bdi')).toHaveTextContent(date.textContent!.trim());
        expect(time.querySelector('bdi')).toHaveTextContent(time.textContent!.trim());
        expect(date).toHaveClass('whitespace-nowrap');
    });
});
