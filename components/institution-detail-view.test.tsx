import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, within } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import type { SeasonBoard } from '@/lib/season-leaderboard';
import type { InstitutionResponse } from '@/lib/types';

const mocks = vi.hoisted(() => ({ season: vi.fn(), membership: vi.fn() }));

vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async ({ locale }: { locale: string }) =>
        createTranslator({ locale, messages: locale === 'ro' ? roMessages : enMessages }),
    ),
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
// The parts that run in the browser have their own tests; here only what they are handed.
vi.mock('@/components/season-leaderboard-section', () => ({
    SeasonLeaderboardSection: (props: Record<string, unknown>) => {
        mocks.season(props);
        return <section data-testid="season-leaderboard" />;
    },
}));
vi.mock('@/components/institution-membership', () => ({
    InstitutionMembership: ({
        children,
        ...props
    }: {
        children: React.ReactNode;
        institutionId: number;
        institutionName: string;
    }) => {
        mocks.membership(props);
        return <div data-testid="membership">{children}</div>;
    },
    InstitutionMembershipControl: () => <button type="button">membership control</button>,
    InstitutionMemberBadge: () => <span>member badge</span>,
}));

import { InstitutionDetailView, InstitutionLoadError } from '@/components/institution-detail-view';

const vianu: InstitutionResponse = {
    id: 2053,
    name: 'Colegiul Naţional de Informatică „Tudor Vianu”',
    type: 'LICEU',
    county: { id: 41, name: 'Sector 1', code: 'S1' },
    country: { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
    address: 'Strada Arh. Ion Mincu 10',
    memberCount: 1065,
    autoApproveRequests: true,
    moderators: [
        { userId: 'u-1', username: 'profesor.info', assignedAt: new Date('2026-10-01T09:00:00') },
    ],
    createdAt: new Date('2025-11-16T21:38:55'),
};
const almaty: InstitutionResponse = {
    id: 3423,
    name: 'Nazarbayev Intellectual school of Science and Mathematics',
    type: 'LICEU',
    county: { id: 999, name: 'International', code: 'XX' },
    country: { code: 'KZ', name: 'Kazakhstan', flagEmoji: '🇰🇿' },
    website: 'https://nis.edu.kz',
    memberCount: 4,
    moderators: [],
    createdAt: new Date('2026-01-10T10:00:00'),
};
const board: SeasonBoard = {
    season: '2026-2027',
    start: '2026-09-01T00:00:00+03:00',
    end: '2027-09-01T00:00:00+03:00',
    entries: [],
};

async function renderView(
    institution: InstitutionResponse,
    { locale = 'ro', signedIn = false }: { locale?: string; signedIn?: boolean } = {},
) {
    const view = await InstitutionDetailView({
        institution,
        seasonBoard: board,
        locale,
        signedIn,
    });
    render(
        <NextIntlClientProvider locale={locale} messages={{}}>
            {view}
        </NextIntlClientProvider>,
    );
}

describe("a school's page, rendered on the server", () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(cleanup);

    it('holds the school: its name as the heading, where it is, its members and address', async () => {
        await renderView(vianu);

        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(vianu.name);
        expect(screen.getByRole('link', { name: 'Sector 1' })).toHaveAttribute(
            'href',
            '/countries/RO/counties/41',
        );
        expect(screen.getByRole('link', { name: 'România' })).toHaveAttribute(
            'href',
            '/countries/RO',
        );
        const metrics = document.querySelector('dl');
        expect(metrics).toHaveTextContent('TipLiceu');
        expect(metrics).toHaveTextContent('JudețSector 1');
        expect(metrics).toHaveTextContent('Total membri1.065');
        expect(screen.getByText('Strada Arh. Ion Mincu 10')).toBeInTheDocument();
        expect(screen.getByText('Aprobare automată activată')).toBeInTheDocument();
    });

    it('lets the browser find out which way its name runs, in the trail above it too', async () => {
        await renderView(vianu);

        const names = screen.getAllByText(vianu.name);
        expect(names.map((name) => name.closest('nav, h1')?.tagName)).toEqual(['NAV', 'H1']);
        for (const name of names) expect(name.closest('[dir]')).toHaveAttribute('dir', 'auto');
    });

    it('writes its website from left to right on every page', async () => {
        // "/https://nis.edu.kz" on the Arabic site, before.
        await renderView(almaty);
        expect(screen.getByRole('link', { name: almaty.website })).toHaveAttribute('dir', 'ltr');
    });

    it('lists its moderators with the day they were named', async () => {
        await renderView(vianu, { locale: 'en' });

        const moderators = screen.getByRole('region', { name: 'Moderators' });
        expect(within(moderators).getByText('profesor.info')).toBeInTheDocument();
        expect(within(moderators).getByText('Assigned on Oct 1, 2026')).toBeInTheDocument();
    });

    it("hands the season leaderboard the server's board", async () => {
        await renderView(vianu);

        expect(screen.getByTestId('season-leaderboard')).toBeInTheDocument();
        expect(mocks.season).toHaveBeenCalledWith({ institutionId: 2053, initialBoard: board });
    });

    it('shows a school abroad by its country, with its website', async () => {
        await renderView(almaty, { locale: 'en' });

        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(almaty.name);
        expect(screen.queryByRole('link', { name: 'International' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Kazakhstan' })).toHaveAttribute(
            'href',
            '/countries/KZ',
        );
        expect(screen.getByRole('link', { name: 'https://nis.edu.kz' })).toHaveAttribute(
            'target',
            '_blank',
        );
        expect(screen.queryByText('County')).not.toBeInTheDocument();
    });

    it('gives a visitor who is not signed in no membership controls', async () => {
        await renderView(vianu);

        expect(screen.queryByTestId('membership')).not.toBeInTheDocument();
        expect(screen.queryByText('membership control')).not.toBeInTheDocument();
        expect(screen.queryByText('member badge')).not.toBeInTheDocument();
        expect(document.querySelector('.platform-page-aside')).toBeNull();
    });

    it('gives a signed-in visitor the control to join or leave, in the header', async () => {
        await renderView(vianu, { signedIn: true });

        expect(mocks.membership).toHaveBeenCalledWith({
            institutionId: 2053,
            institutionName: vianu.name,
        });
        const header = screen.getByRole('banner');
        expect(within(header).getByText('membership control')).toBeInTheDocument();
        expect(screen.getByText('member badge')).toBeInTheDocument();
        // The whole page is inside, so that the control and the badge share its state.
        expect(
            within(screen.getByTestId('membership')).getByRole('heading', { level: 1 }),
        ).toBeInTheDocument();
    });
});

describe('a school the server could not read', () => {
    afterEach(cleanup);

    it('offers to read it again, or to go back to the list', async () => {
        render(await InstitutionLoadError({ institutionId: 77, locale: 'en' }));

        expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute(
            'href',
            '/en/institutions/77',
        );
        expect(screen.getByRole('link', { name: 'Back to institutions' })).toHaveAttribute(
            'href',
            '/institutions',
        );
    });
});
