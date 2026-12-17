import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ locale: 'ro', fetchPublicApi: vi.fn() }));

vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async (namespace: 'rating') =>
        createTranslator({
            locale: mocks.locale,
            messages: mocks.locale === 'ro' ? roMessages : enMessages,
            namespace,
        }),
    ),
}));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => mocks.locale }));
vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));
vi.mock('@/lib/seo/page-metadata', () => ({ generateRatingGuideMetadata: vi.fn() }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import RatingGuidePage from '@/app/[locale]/rating/page';

const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });

async function renderPage(locale: 'ro' | 'en' = 'ro') {
    mocks.locale = locale;
    return render(await RatingGuidePage());
}

const rowsOf = (table: HTMLElement) =>
    within(table)
        .getAllByRole('row')
        .map((row) => [...row.children].map((cell) => cell.textContent));
/** The titles' table; the levels' comes after it. */
const rows = () => rowsOf(screen.getAllByRole('table')[0]);

describe('the rating guide', () => {
    beforeEach(() => mocks.fetchPublicApi.mockReset());

    it('lists the titles from the highest, with how many hold each', async () => {
        mocks.fetchPublicApi.mockResolvedValue(
            answer({
                titles: [
                    { title: 'NOVICE', from: 0, count: 115 },
                    { title: 'MASTER', from: 2200, count: 2 },
                ],
            }),
        );
        await renderPage();

        expect(rows()).toEqual([
            ['Titlu', 'Rating', 'Participanți acum'],
            ['Mare Maestru', 'de la 2400', '0'],
            ['Maestru', 'de la 2200', '2'],
            ['Candidat Maestru', 'de la 2000', '0'],
            ['Expert', 'de la 1800', '0'],
            ['Specialist', 'de la 1600', '0'],
            ['Practician', 'de la 1400', '0'],
            ['Ucenic', 'de la 1200', '0'],
            ['Începător', 'sub 1200', '115'],
        ]);
        expect(
            screen.getByRole('heading', { name: 'Toată lumea pornește de la 1000' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Vezi clasamentul după rating' })).toHaveAttribute(
            'href',
            '/leaderboard',
        );
    });

    it('sets the rating and the level side by side', async () => {
        mocks.fetchPublicApi.mockResolvedValue(answer({}, false));
        await renderPage();

        const said = (track: string) =>
            within(screen.getByRole('region', { name: track }))
                .getAllByRole('definition')
                .map((cell) => cell.textContent);
        expect(said('Competiție')).toEqual([
            'Cât de bine concurezi față de ceilalți',
            'Locul tău în rundele cu rating',
            'Urcă sau coboară după fiecare rundă',
            '8 titluri (Începător – Mare Maestru)',
            'Participă la rundele cu rating',
        ]);
        expect(said('Antrenament')).toEqual([
            'Câtă experiență ai strâns',
            'Punctele: cel mai bun scor la fiecare problemă. XP-ul: realizările',
            'Crește în ritmul tău',
            '50 de niveluri (Bronz – Diamant)',
            'Rezolvă probleme și strânge realizări',
        ]);
        expect(rowsOf(screen.getAllByRole('table')[1])).toEqual([
            ['Treaptă', 'Niveluri'],
            ['💎Diamant', '41–50'],
            ['🏆Platină', '31–40'],
            ['🥇Aur', '21–30'],
            ['🥈Argint', '11–20'],
            ['🥉Bronz', '1–10'],
        ]);
    });

    it('is for everyone, not only for pupils', async () => {
        mocks.fetchPublicApi.mockResolvedValue(answer({}, false));
        await renderPage();

        expect(
            screen.getByText(/pentru toată lumea: elevi, studenți și profesioniști/),
        ).toBeInTheDocument();
        expect(screen.getByText('Pentru cine este ratingul?')).toBeInTheDocument();
    });

    it('does without the counts when they cannot be read', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        for (const reply of [
            () => Promise.resolve(answer({}, false)),
            () => Promise.resolve(answer({ entries: [] })),
            () => Promise.reject(new Error('down')),
        ]) {
            mocks.fetchPublicApi.mockImplementationOnce(reply);
            const { unmount } = await renderPage();
            expect(rows()[0]).toEqual(['Titlu', 'Rating']);
            expect(rows()).toHaveLength(9);
            unmount();
        }
    });

    it('has every text in both languages', async () => {
        mocks.fetchPublicApi.mockResolvedValue(answer({}, false));
        for (const locale of ['ro', 'en'] as const) {
            const { container, unmount } = await renderPage(locale);
            expect(container.textContent).not.toMatch(/(rating|level)\.[a-z]+\./);
            unmount();
        }
        await renderPage('en');
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Rating and level');
        // Five comparisons for each of the two tracks, and seven questions.
        expect(screen.getAllByRole('term')).toHaveLength(17);
    });
});
