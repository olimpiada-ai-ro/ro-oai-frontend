import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProblemsPage, { generateMetadata } from './page';

const fetchApi = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ fetchApi }));
vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error('outside the archive');
    },
}));
vi.mock('next-auth/next', () => ({ getServerSession: async () => null }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'en' }));
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: string[], Page: unknown) => Page }));
vi.mock('@/lib/seo/page-metadata', () => ({
    generateProblemsListMetadata: (locale: string, query: { page?: string }) => ({
        alternates: { canonical: `/${locale}/problems?page=${query?.page}` },
    }),
}));
vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('@/components/problems-page-client', () => ({ ProblemsPageClient: () => null }));
vi.mock('@/components/problem-sets-row', () => ({ ProblemSetsRow: () => null }));
vi.mock('@/components/problem-starter-row', () => ({ ProblemStarterRow: () => null }));
vi.mock('@/components/platform-page-shell', () => ({
    PlatformPageShell: 'main',
    PlatformPageHeader: 'header',
    PlatformEmptyState: 'aside',
}));

describe('problem archive', () => {
    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        fetchApi
            .mockReset()
            .mockImplementation(() =>
                Promise.resolve(Response.json({ content: [], page: { totalPages: 7 } })),
            );
    });
    afterEach(() => vi.unstubAllEnvs());

    it('sends no canonical and returns noindex before the page triggers notFound', async () => {
        const searchParams = Promise.resolve({ page: '7', size: '20' });
        expect(await generateMetadata({ searchParams })).toEqual({ robots: { index: false } });
        expect(fetchApi).toHaveBeenCalledWith('https://api.example.test/problems?page=7&size=20');
        await expect(ProblemsPage({ searchParams })).rejects.toThrow('outside the archive');
    });

    it('keeps the normal localized metadata on the final page', async () => {
        const searchParams = Promise.resolve({ page: '6', size: '20' });
        expect(await generateMetadata({ searchParams })).toEqual({
            alternates: { canonical: '/en/problems?page=6' },
        });
    });

    it('does not noindex a page on a failed API request', async () => {
        fetchApi.mockRejectedValueOnce(new Error('offline'));
        const searchParams = Promise.resolve({ page: '7', size: '20' });
        expect(await generateMetadata({ searchParams })).toHaveProperty('alternates.canonical');
    });

    it('does not request an archive page for a filter', async () => {
        const searchParams = Promise.resolve({ page: '7', size: '20', tag: 'nlp' });
        expect(await generateMetadata({ searchParams })).toHaveProperty('alternates.canonical');
        expect(fetchApi).not.toHaveBeenCalled();
    });
});
