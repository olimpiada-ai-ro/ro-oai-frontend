import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';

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
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: unknown, page: unknown) => page }));
vi.mock('@/components/structured-data', () => ({ StructuredData: () => null }));
vi.mock('@/components/roadmap-details', () => ({ default: () => null }));
vi.mock('@/lib/api', () => ({
    fetchApi: async (url: string) =>
        Response.json(
            url.endsWith('/roadmap/tree')
                ? []
                : { title: 'What is pandas?', slug: 'pandas', html: '<p>Text.</p>' },
        ),
}));

import RoadmapPage from './page';

describe('a page of the library on the Arabic site', () => {
    afterEach(cleanup);

    it('runs its English title from left to right', async () => {
        renderOnArabicPage(await RoadmapPage({ params: Promise.resolve({ slug: 'pandas' }) }));
        expect(directionOf('What is pandas?')).toBe('ltr');
    });
});
