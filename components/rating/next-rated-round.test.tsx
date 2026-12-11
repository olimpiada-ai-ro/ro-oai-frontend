import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import type { RatedRound } from '@/lib/rating';

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { NextRatedRound } from '@/components/rating/next-rated-round';

const round: RatedRound = {
    competitionId: 38,
    name: 'Runda de iarnă',
    nameEn: 'Winter round',
    start: '2026-12-13T22:00:00Z',
    end: '2026-12-20T21:59:59Z',
    weight: 1,
};

function renderRound(over: Partial<RatedRound> = {}, locale: 'ro' | 'en' = 'ro') {
    return render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'ro' ? roMessages : enMessages}
            timeZone="Europe/Bucharest"
        >
            <NextRatedRound round={{ ...round, ...over }} />
        </NextIntlClientProvider>,
    );
}

describe('NextRatedRound', () => {
    beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-11T12:00:00Z') }));
    afterEach(() => vi.useRealTimers());

    it('invites to a round that has yet to start', () => {
        renderRound();

        expect(
            screen.getByRole('region', { name: 'Următoarea rundă cu rating' }),
        ).toHaveTextContent('Runda de iarnă');
        expect(screen.getByText(/^Începe: 14 dec\. 2026/)).toBeInTheDocument();
        expect(screen.queryByText(/pe jumătate/)).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Vezi runda' })).toHaveAttribute(
            'href',
            '/competitions/38',
        );
    });

    it('says when a round under way ends, and that a casual one counts half', () => {
        vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
        renderRound({ weight: 0.5 }, 'en');

        expect(screen.getByRole('region', { name: 'Rated round under way' })).toHaveTextContent(
            'Winter round',
        );
        expect(screen.getByText(/^Ends: Dec 20, 2026.*counts half$/)).toBeInTheDocument();
    });

    it('keeps the round its name where it has no English one', () => {
        renderRound({ nameEn: null }, 'en');
        expect(screen.getByText('Runda de iarnă')).toBeInTheDocument();
    });
});
