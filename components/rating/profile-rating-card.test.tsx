import { render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ fetchRatingProfile: vi.fn() }));

vi.mock('@/lib/rating', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rating')>()),
    fetchRatingProfile: mocks.fetchRatingProfile,
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { ProfileRatingCard, yScale } from '@/components/rating/profile-rating-card';

function renderCard(isOwnProfile = false) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <ProfileRatingCard profileIdentifier="ana" isOwnProfile={isOwnProfile} />
        </NextIntlClientProvider>,
    );
}

describe('ProfileRatingCard', () => {
    beforeEach(() => mocks.fetchRatingProfile.mockReset());

    it('shows the rating, its tier, the next tier and every rated round', async () => {
        mocks.fetchRatingProfile.mockResolvedValue({
            rating: 862,
            tier: 'NETWORK',
            peak: 874,
            contests: 2,
            history: [
                {
                    competitionId: 11,
                    competitionName: 'Etapa locală',
                    competitionNameEn: 'Local stage',
                    date: '2026-01-24T10:00:00Z',
                    ratingBefore: 800,
                    ratingAfter: 874,
                    delta: 74,
                    rank: 3,
                    fieldSize: 41,
                },
                {
                    competitionId: 14,
                    competitionName: 'Etapa județeană',
                    competitionNameEn: null,
                    date: '2026-03-07T10:00:00Z',
                    ratingBefore: 874,
                    ratingAfter: 862,
                    delta: -12,
                    rank: 20,
                    fieldSize: 60,
                },
            ],
        });

        renderCard();

        expect(await screen.findByText('Încă 38 puncte până la Ansamblu.')).toBeInTheDocument();
        const current = screen.getByText('Rating actual').parentElement as HTMLElement;
        expect(current).toHaveTextContent('862');
        expect(current).toHaveTextContent('Rețea');
        expect(screen.getByText('Maxim').parentElement).toHaveTextContent('874');
        expect(screen.getByText('2 runde')).toBeInTheDocument();
        const rounds = within(screen.getByRole('list')).getAllByRole('listitem');
        expect(rounds).toHaveLength(2);
        expect(rounds[0]).toHaveTextContent('Etapa județeană');
        expect(rounds[0]).toHaveTextContent('locul 20 din 60');
        expect(rounds[0]).toHaveTextContent('−12');
        expect(rounds[1]).toHaveTextContent('+74');
        expect(within(rounds[1]).getByRole('link')).toHaveAttribute('href', '/competitions/11');
    });

    it('explains a missing rating', async () => {
        mocks.fetchRatingProfile.mockResolvedValue({
            rating: null,
            tier: null,
            peak: null,
            contests: 0,
            history: [],
        });

        renderCard(true);

        expect(await screen.findByText('Fără rating încă')).toBeInTheDocument();
        expect(
            screen.getByText('Ratingul apare după prima rundă cu rating la care participi.'),
        ).toBeInTheDocument();
    });

    it('says when the rating cannot be loaded', async () => {
        mocks.fetchRatingProfile.mockResolvedValue(null);
        renderCard();
        await waitFor(() =>
            expect(screen.getByText('Nu am putut încărca ratingul.')).toBeInTheDocument(),
        );
    });
});

describe('yScale', () => {
    it('pads the ratings on round steps', () => {
        expect(yScale([800, 830, 814])).toEqual({
            domain: [750, 900],
            ticks: [750, 800, 850, 900],
        });
        expect(yScale([800, 1020])).toEqual({
            domain: [700, 1100],
            ticks: [700, 800, 900, 1000, 1100],
        });
        expect(yScale([650, 1150])).toEqual({ domain: [600, 1200], ticks: [600, 800, 1000, 1200] });
    });
});
