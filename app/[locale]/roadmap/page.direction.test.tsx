import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/ar.json';
import { renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('next-auth/next', () => ({ getServerSession: async () => ({ user: {} }) }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/seo/page-metadata', () => ({ generatePathMetadata: () => ({}) }));
vi.mock('@/lib/api', () => ({ fetchApi: async () => Response.json([]) }));
vi.mock('@/lib/onia-path', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/onia-path')>()),
    fetchPath: async () => ({
        totalWeeks: 4,
        enrollment: { startWeek: 1, startedAt: '2026-12-01T10:00:00Z', currentWeek: 3 },
        next: null,
        modules: [
            { title: 'Primele modele', titleEn: 'First models (week 1)', weekFrom: 1 },
            { title: 'Arbori', titleEn: 'Why trees?', weekFrom: 3, scheduled: true },
        ].map((module, index) => ({
            slug: `module-${index}`,
            position: index + 1,
            summary: null,
            summaryEn: null,
            weekTo: module.weekFrom + 1,
            progress: { done: 0, total: 4 },
            status: 'NOT_STARTED',
            current: false,
            scheduled: false,
            ...module,
        })),
    }),
}));
// Server components of their own: a test cannot draw them inside the page.
vi.mock('@/components/path/path-library', () => ({ PathLibrary: () => null }));
vi.mock('@/components/path/path-module-card', () => ({ PathModuleCard: () => null }));
vi.mock('@/components/path/path-next-step', () => ({ PathNextStepLink: () => null }));

import PathPage from './page';

describe('the page of the ONIA path on the Arabic site', () => {
    afterEach(cleanup);

    it('links to the theory library in the current language', async () => {
        renderOnArabicPage(await PathPage());
        expect(
            screen.getByRole('link', { name: messages.navigation.theory }).getAttribute('href'),
        ).toBe('/theory');
    });

    it('sets the English names of the modules apart in its Arabic sentences', async () => {
        renderOnArabicPage(await PathPage());
        // "This week: module 2, Why trees?", and the weeks one may start in.
        expect(
            screen.getByText((text, element) => element?.tagName === 'P' && text.includes('Why')),
        ).toHaveProperty('textContent', expect.stringContaining(setApart('Why trees?')));
        const weeks = screen.getAllByRole('option', { hidden: true });
        expect(weeks[0].textContent).toContain(setApart('First models (week 1)'));
        expect(weeks[1].textContent).toContain(setApart('Why trees?'));
    });
});
