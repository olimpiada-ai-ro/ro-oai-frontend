import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import type { RatingChange, RatingProfile } from '@/lib/rating';

const mocks = vi.hoisted(() => ({ chart: vi.fn() }));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
// The drawing has no size in tests; its own numbers are in rating-chart.test.ts.
vi.mock('@/components/rating/rating-chart', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/components/rating/rating-chart')>()),
    RatingChart: (props: Record<string, unknown>) => {
        mocks.chart(props);
        return <div data-testid="rating-chart" />;
    },
}));

import { ProfileRatingCard } from '@/components/rating/profile-rating-card';

const change = (over: Partial<RatingChange>): RatingChange => ({
    competitionId: 11,
    competitionName: 'Etapa locală',
    competitionNameEn: 'Local stage',
    date: '2026-02-14T10:00:00Z',
    ratingBefore: 1000,
    ratingAfter: 1402,
    delta: 402,
    rank: 62,
    fieldSize: 217,
    performance: 1718,
    titleBefore: null,
    titleAfter: 'PRACTITIONER',
    first: true,
    low: 1449,
    high: 1863,
    weight: 1,
    score: 200,
    ...over,
});

const rated: RatingProfile = {
    rating: 2113,
    title: 'CANDIDATE_MASTER',
    peak: 2140,
    peakTitle: 'CANDIDATE_MASTER',
    contests: 3,
    history: [
        change({}),
        change({
            competitionId: 23,
            competitionName: 'Lot - Proba 1',
            competitionNameEn: null,
            date: '2026-05-23T10:00:00Z',
            ratingBefore: 1402,
            ratingAfter: 2140,
            delta: 738,
            rank: 2,
            fieldSize: 31,
            performance: 2335,
            titleBefore: 'PRACTITIONER',
            titleAfter: 'CANDIDATE_MASTER',
            first: false,
        }),
        change({
            competitionId: 26,
            competitionName: 'Temă IOAI',
            competitionNameEn: 'IOAI home task',
            date: '2026-08-03T10:00:00Z',
            ratingBefore: 2140,
            ratingAfter: 2113,
            delta: -27,
            rank: 20,
            fieldSize: 27,
            performance: 1900,
            titleBefore: 'CANDIDATE_MASTER',
            titleAfter: 'CANDIDATE_MASTER',
            first: false,
            weight: 0.5,
        }),
    ],
    place: 5,
    ratedStudents: 357,
    low: 2041,
    high: 2217,
    bestPerformance: 2335,
    start: 1000,
    nextRound: null,
};

function renderCard({
    profile = rated,
    locale = 'ro',
}: { profile?: RatingProfile; locale?: 'ro' | 'en' } = {}) {
    return render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'ro' ? roMessages : enMessages}
            timeZone="Europe/Bucharest"
        >
            <ProfileRatingCard profile={profile} />
        </NextIntlClientProvider>,
    );
}

describe('ProfileRatingCard', () => {
    beforeEach(() => mocks.chart.mockReset());

    it('lists the rounds, newest first, with what each changed', () => {
        renderCard();

        const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
        expect(rows).toHaveLength(3);
        expect(rows[0]).toHaveTextContent('Temă IOAI');
        expect(rows[0]).toHaveTextContent('contează pe jumătate');
        expect(rows[0]).toHaveTextContent('20 din 27');
        expect(rows[0]).toHaveTextContent('−27');
        expect(rows[0]).not.toHaveTextContent('a devenit');
        expect(rows[1]).toHaveTextContent('+738');
        expect(rows[1]).toHaveTextContent('a devenit Candidat Maestru');
        expect(rows[1]).not.toHaveTextContent('contează pe jumătate');
        // A first rating is a starting point, not a gain.
        expect(rows[2]).toHaveTextContent('primul rating');
        expect(rows[2]).toHaveTextContent('pornește ca Practician');
        expect(rows[2]).not.toHaveTextContent('+402');
        expect(within(rows[2]).getByRole('link')).toHaveAttribute('href', '/competitions/11');
    });

    it('draws the rounds from the start value, and hides what is switched off', async () => {
        const user = userEvent.setup();
        renderCard();

        const first = mocks.chart.mock.lastCall?.[0];
        expect(first.points.map((point: { rating: number }) => point.rating)).toEqual([
            1000, 1402, 2140, 2113,
        ]);
        expect(first).toMatchObject({ showPerformance: true, showRange: true });

        const toggle = screen.getByRole('button', { name: 'Performanța din rundă' });
        expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await user.click(toggle);
        expect(toggle).toHaveAttribute('aria-pressed', 'false');
        expect(mocks.chart.mock.lastCall?.[0]).toMatchObject({
            showPerformance: false,
            showRange: true,
        });
    });

    it('names the rounds in English for an English reader, where they have a name', () => {
        renderCard({ locale: 'en' });

        expect(screen.getByRole('link', { name: 'Local stage' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lot - Proba 1' })).toBeInTheDocument();
    });

    it('has nothing to show before the first rated round', () => {
        const { container } = renderCard({ profile: { ...rated, rating: null, history: [] } });
        expect(container).toBeEmptyDOMElement();
    });
});
