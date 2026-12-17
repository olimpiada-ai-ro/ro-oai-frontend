import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import CountyRankingsPage from './counties/page';
import InstitutionRankingsPage from './institutions/page';

const api = vi.hoisted(() => ({
    getInstitutionRankings: vi.fn(),
    getCountyRankings: vi.fn(),
    getCounties: vi.fn(),
}));

vi.mock('@/lib/api', () => api);
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'en' }));
vi.mock('@/lib/seo/page-metadata', () => ({
    generateCountyRankingsMetadata: vi.fn(),
    generateInstitutionRankingsMetadata: vi.fn(),
}));
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: string[], Page: unknown) => Page }));
vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('next-intl/server', () => ({
    getTranslations: async () => createTranslator({ locale: 'en', messages }),
    setRequestLocale: vi.fn(),
}));

const county = { id: 7, name: 'Argeș', code: 'AG' };
const school = {
    rank: 101,
    totalScore: 119,
    memberCount: 4,
    institution: {
        id: 123,
        name: 'Example School',
        type: 'LICEU',
        county,
        country: { code: 'RO', name: 'Romania', flagEmoji: '🇷🇴' },
    },
};

async function page(Page: typeof CountyRankingsPage) {
    return (
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            {await Page({ params: Promise.resolve({ locale: 'en' }) })}
        </NextIntlClientProvider>
    );
}

describe('public rankings', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        api.getCounties.mockResolvedValue([]);
        api.getInstitutionRankings.mockResolvedValue([school]);
        api.getCountyRankings.mockResolvedValue([
            {
                rank: 1,
                county,
                totalUsers: 45,
                institutionCount: 3,
                averageUsersPerInstitution: 15,
            },
        ]);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('renders the full public institution board with detail links before JavaScript runs', async () => {
        const tree = await page(InstitutionRankingsPage);
        const html = renderToStaticMarkup(tree);
        expect(html).toContain('href="/institutions/123"');
        expect(html).toContain('Example School');
        expect(html).toContain('119');
        expect(api.getInstitutionRankings).toHaveBeenCalledWith(undefined, 0);
        render(tree);
        expect(api.getInstitutionRankings).toHaveBeenCalledTimes(1);
    });

    it('renders county links server-side and reuses the rows on the client', async () => {
        const tree = await page(CountyRankingsPage);
        const html = renderToStaticMarkup(tree);
        expect(html).toContain('href="/countries/RO/counties/7"');
        expect(html).toContain('Argeș');
        expect(api.getCountyRankings).toHaveBeenCalledWith(0);
        render(tree);
        expect(api.getCountyRankings).toHaveBeenCalledTimes(1);
    });

    it('distinguishes an empty public board from a failed request', async () => {
        api.getCountyRankings.mockResolvedValueOnce([]);
        const tree = await page(CountyRankingsPage);
        expect(renderToStaticMarkup(tree)).toContain(messages.rankings.noResults);
        render(tree);
        expect(api.getCountyRankings).toHaveBeenCalledTimes(1);
    });

    it('restores the original board when a filter is cleared before its response arrives', async () => {
        render(await page(InstitutionRankingsPage));
        const pending = Promise.withResolvers<never[]>();
        api.getInstitutionRankings.mockReturnValueOnce(pending.promise);
        const type = screen.getByRole('combobox', { name: messages.institutions.filterByType });
        function choose(name: string) {
            fireEvent.keyDown(type, { key: 'Enter' });
            fireEvent.keyDown(screen.getByRole('option', { name }), { key: 'Enter' });
        }
        choose(messages.institutions.types.gimnaziu);
        expect(api.getInstitutionRankings).toHaveBeenLastCalledWith({ type: 'GIMNAZIU' }, 0);
        choose(messages.institutions.allTypes);
        await act(async () => pending.resolve([]));
        expect(screen.getByText('Example School')).toBeTruthy();
        expect(api.getInstitutionRankings).toHaveBeenCalledTimes(2);
    });

    it('retries in the browser if the server could not fetch the board', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getInstitutionRankings.mockRejectedValueOnce(new Error('503'));
        render(await page(InstitutionRankingsPage));
        await screen.findByText('Example School');
        expect(api.getInstitutionRankings).toHaveBeenCalledTimes(2);
    });
});
