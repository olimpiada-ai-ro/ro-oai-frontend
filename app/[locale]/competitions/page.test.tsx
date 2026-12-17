import '@testing-library/jest-dom/vitest';

import { text } from 'node:stream/consumers';

import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ fetchApi: vi.fn() }));

// Lazy loading as the app router does it, in the server's HTML too.
vi.mock('next/dynamic', async () => ({
    default: (await import('next/dist/shared/lib/app-dynamic')).default,
}));
vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error('outside the archive');
    },
    usePathname: () => '/ro/competitions',
    useRouter: () => ({}),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async (namespace?: 'competitions.list') =>
        createTranslator({ locale: 'ro', messages: roMessages, namespace }),
    ),
}));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'ro' }));
// The page itself, without the messages it sends the browser.
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: string[], Page: unknown) => Page }));
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));
vi.mock('@/lib/current-competition', () => ({
    getCurrentCompetitionState: async () => ({ testAccess: false }),
}));
vi.mock('@/lib/live-competitions-server', () => ({
    getRunningCompetitions: async () => ({ competitions: [] }),
    toLiveCompetition: vi.fn(),
}));
vi.mock('@/lib/seo/page-metadata', () => ({
    generateCompetitionsListMetadata: (locale: string, query: { page?: string }) => ({
        alternates: { canonical: `/${locale}/competitions?page=${query?.page}` },
    }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
        <a href={typeof href === 'string' ? href : '#'} {...rest}>
            {children}
        </a>
    ),
}));
// The animation code is on its way and never gets here.
vi.mock('@/lib/motion-features', () => new Promise(() => {}));

import CompetitionsPage, { generateMetadata } from '@/app/[locale]/competitions/page';
import { MotionProvider } from '@/components/motion-provider';

const round = {
    id: 37,
    name: 'ONIA Winter-Warmup #1',
    shortDescription: 'Prima rundă de încălzire.',
    startTime: '2026-12-06T22:00:00Z',
    endTime: '2026-12-13T21:59:59Z',
    competitionType: 'CLASSIC',
    joined: false,
    highlighted: false,
};

const Page = CompetitionsPage as unknown as (props: object) => Promise<React.ReactElement>;

const page = async () => (
    <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
        <MotionProvider>{await Page({})}</MotionProvider>
    </NextIntlClientProvider>
);

/** How much of an element can be seen: its own opacity and that of everything around it. */
function opacityOf(element: Element | null): number {
    if (!element) return 1;
    const { opacity } = getComputedStyle(element);
    return (opacity === '' ? 1 : Number(opacity)) * opacityOf(element.parentElement);
}

describe('the competitions page', () => {
    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        mocks.fetchApi.mockClear();
        mocks.fetchApi.mockResolvedValue({
            ok: true,
            json: async () => ({
                content: [round],
                page: { size: 9, number: 0, totalElements: 1, totalPages: 1 },
            }),
        });
    });

    afterEach(() => {
        cleanup();
        document.body.innerHTML = '';
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
    });

    it('returns only noindex when the next archive page does not exist', async () => {
        mocks.fetchApi.mockResolvedValueOnce(
            Response.json({ content: [], page: { totalPages: 3 } }),
        );
        const searchParams = Promise.resolve({ page: '3', size: '9' });
        expect(await generateMetadata({ searchParams })).toEqual({ robots: { index: false } });
        expect(mocks.fetchApi).toHaveBeenCalledWith(
            'https://api.example.test/competitions?page=3&size=9',
        );
    });

    it('keeps localized metadata on the last page and when the archive is unavailable', async () => {
        const searchParams = Promise.resolve({ page: '2', size: '9' });
        const normal = { alternates: { canonical: '/ro/competitions?page=2' } };
        mocks.fetchApi.mockResolvedValueOnce(
            Response.json({ content: [], page: { totalPages: 3 } }),
        );
        expect(await generateMetadata({ searchParams })).toEqual(normal);
        mocks.fetchApi.mockResolvedValueOnce({ ok: false, status: 503 });
        expect(await generateMetadata({ searchParams })).toEqual(normal);
    });

    it('does not request the archive for filtered metadata', async () => {
        const searchParams = Promise.resolve({ page: '3', search: 'demo' });
        expect(await generateMetadata({ searchParams })).toHaveProperty('alternates.canonical');
        expect(mocks.fetchApi).not.toHaveBeenCalled();
    });

    it('sends an out-of-range public page to the not-found boundary', async () => {
        await expect(
            Page({ searchParams: Promise.resolve({ page: '1', size: '9' }) }),
        ).rejects.toThrow('outside the archive');
    });

    // Nothing the browser does later takes a hidden style out of this HTML for certain: the
    // animation code may come late or not at all, and leaves it alone when motion is reduced.
    it('comes from the server with everything in sight', async () => {
        const { prelude } = await prerenderToNodeStream(await page());
        document.body.innerHTML = await text(prelude);

        expect(opacityOf(screen.getByRole('heading', { level: 1 }))).toBe(1);
        expect(opacityOf(screen.getByText(round.shortDescription))).toBe(1);
    });

    it('shows the list to somebody who clicks their way here before the animation code', async () => {
        render(await page());

        expect(opacityOf(await screen.findByText(round.shortDescription))).toBe(1);
        expect(opacityOf(screen.getByRole('heading', { level: 1 }))).toBe(1);
    });

    // Next.js tells them which page was opened, by its title and so in the page's language. An
    // English "Page content loaded" used to follow, in all 30 languages.
    it('leaves it to Next.js to tell screen readers that the page has changed', async () => {
        const { container } = render(await page());
        await screen.findByText(round.shortDescription);

        expect(container.querySelector('[role="status"], [aria-live]')).not.toBeInTheDocument();
    });

    it('says so in plain sight when the list cannot be loaded', async () => {
        mocks.fetchApi.mockResolvedValue({ ok: false, status: 503 });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { prelude } = await prerenderToNodeStream(await page());
        document.body.innerHTML = await text(prelude);

        expect(opacityOf(screen.getByText(roMessages.competitions.list.error))).toBe(1);
    });
});
