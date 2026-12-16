import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('next-auth/next', () => ({ getServerSession: async () => ({ user: {} }) }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/seo/page-metadata', () => ({ generateProblemSetMetadata: () => ({}) }));
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: unknown, page: unknown) => page }));
vi.mock('@/lib/problem-sets', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/problem-sets')>()),
    fetchProblemSet: async () => ({
        kind: 'found',
        set: {
            id: 1,
            slug: 'first-ten',
            title: 'Primele 10 (ușoare)',
            titleEn: 'The first 10 (easy)',
            description: 'De unde începi?',
            descriptionEn: 'Where do you start?',
            progress: { solved: 1, improvable: 0, attempted: 0, total: 2 },
            visibility: 'PUBLIC',
            problems: [
                { id: 3, title: 'Iris (easy)', progressStatus: 'SOLVED' },
                { id: 4, title: 'Will it rain?', progressStatus: 'NOT_STARTED' },
            ],
        },
    }),
}));
vi.mock('@/components/problem-list', () => ({ ProblemList: () => null }));
// A server component of its own: a test cannot draw it inside the page.
vi.mock('@/components/problem-set-card', () => ({ ProblemSetProgressBar: () => null }));

import ProblemSetPage from './page';

describe('the page of a problem set on the Arabic site', () => {
    afterEach(cleanup);

    it('runs the English texts about it, and the problem to go on with, from left to right', async () => {
        renderOnArabicPage(
            await ProblemSetPage({ params: Promise.resolve({ slug: 'first-ten' }) }),
        );
        expect(directionOf('The first 10 (easy)')).toBe('ltr');
        expect(directionOf('Where do you start?')).toBe('ltr');
        // In the middle of an Arabic sentence, on the button.
        expect(document.body.textContent).toContain(setApart('Will it rain?'));
    });
});
