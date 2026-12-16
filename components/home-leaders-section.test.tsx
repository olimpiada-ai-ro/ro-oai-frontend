import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { HomeLeadersSection } from '@/components/home-leaders-section';
import { normalizeIdentityPresentation } from '@/lib/identity-presentation';
import type { LeadingCompetitor, LeadingSolver } from '@/lib/top-leaders';

vi.mock('next-intl/server', async () => {
    const { createTranslator } = await import('next-intl');
    const messages = (await import('@/locales/ro.json')).default;
    return {
        getTranslations: async (namespace: string) =>
            createTranslator({ locale: 'ro', messages, namespace: namespace as never }),
    };
});
vi.mock('@/i18n/routing', () => ({
    Link: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
}));
// How the rows move has its own tests.
vi.mock('@/components/auto-scroll', () => ({
    AutoScrollGroup: ({ children }: { children: React.ReactNode }) => children,
    AutoScrollToggle: ({ pauseLabel }: { pauseLabel: string }) => <button>{pauseLabel}</button>,
    AutoScrollStrip: ({ label, children }: { label: string; children: React.ReactNode }) => (
        <ol aria-label={label}>{children}</ol>
    ),
}));

const person = (place: number) => ({
    place,
    userId: `id-${place}`,
    username: `user${place}`,
    avatar: null,
    avatarInitials: 'U',
    country: { code: 'RO', name: 'Romania' },
});
const competitors: LeadingCompetitor[] = [1, 2, 3].map((place) => ({
    ...person(place),
    rating: 2300 - place,
    title: place === 1 ? 'MASTER' : 'CANDIDATE_MASTER',
}));
const solvers: LeadingSolver[] = [1, 2, 3].map((place) => ({
    ...person(place + 10),
    place,
    points: 10681.59 - place,
    solved: place,
}));

async function renderSection(leaders: {
    competitors: LeadingCompetitor[];
    solvers: LeadingSolver[];
}) {
    const section = await HomeLeadersSection({ leaders, locale: 'ro' });
    render(
        <NextIntlClientProvider locale="ro" messages={{}}>
            {section}
        </NextIntlClientProvider>,
    );
}

const cards = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem');

describe('HomeLeadersSection', () => {
    it('keeps the rating title and profile link when adding the account title', async () => {
        const identityPresentation = normalizeIdentityPresentation({
            title: { name: 'Platform staff' },
            usernameStyle: { color: 'CYAN' },
        });
        await renderSection({
            competitors: [{ ...competitors[0], identityPresentation }, ...competitors.slice(1)],
            solvers,
        });
        const rated = cards('Top 3 la competiții');
        expect(rated[0]).toHaveTextContent(/user1.*Platform staff.*Maestru.*2299/);
        expect(within(rated[0]).getByRole('link')).toHaveAttribute('href', '/profile/user1');
        expect(within(rated[0]).getByText('user1')).toHaveClass('user-identity-color--cyan');
        expect(within(rated[1]).queryByTestId('user-identity-title')).toBeNull();
    });

    it('lists the first by rating and the first by points, apart', async () => {
        await renderSection({ competitors, solvers });

        expect(screen.getByRole('region', { name: 'Cei mai buni pe MLCompete' })).toBeVisible();
        const rated = cards('Top 3 la competiții');
        expect(rated).toHaveLength(4);
        expect(rated[0]).toHaveTextContent(/Locul 1:.*user1.*Maestru.*2299.*Rating/);
        expect(rated[1]).toHaveTextContent(/Locul 2:.*user2.*Candidat Maestru.*2298/);
        expect(within(rated[0]).getByRole('link')).toHaveAttribute('href', '/profile/user1');
        expect(within(rated[0]).getByRole('img', { name: 'România' })).toBeInTheDocument();

        const solving = cards('Top 3 la probleme');
        expect(solving[0]).toHaveTextContent(/Locul 1:.*user11.*1 problemă rezolvată.*10\.681/);
        expect(solving[1]).toHaveTextContent('2 probleme rezolvate');
        expect(solving[0]).toHaveTextContent('puncte');
    });

    it('ends each row with a place for the reader', async () => {
        await renderSection({ competitors, solvers });

        const last = (name: string) => cards(name).at(-1) as HTMLElement;
        expect(last('Top 3 la competiții')).toHaveTextContent('Aici poți fi tu');
        expect(within(last('Top 3 la competiții')).getByRole('link')).toHaveAttribute(
            'href',
            '/competitions',
        );
        expect(within(last('Top 3 la probleme')).getByRole('link')).toHaveAttribute(
            'href',
            '/problems',
        );
    });

    it('leads to the whole of each leaderboard', async () => {
        await renderSection({ competitors, solvers });

        expect(screen.getByRole('link', { name: 'Clasamentul după rating' })).toHaveAttribute(
            'href',
            '/leaderboard',
        );
        expect(screen.getByRole('link', { name: 'Clasamentul după puncte' })).toHaveAttribute(
            'href',
            '/leaderboard?view=points',
        );
    });

    it('does without a list that is missing', async () => {
        await renderSection({ competitors: [], solvers });

        expect(screen.queryByText(/la competiții$/)).not.toBeInTheDocument();
        expect(cards('Top 3 la probleme')).toHaveLength(4);
    });
});
