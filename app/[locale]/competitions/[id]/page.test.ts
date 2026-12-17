import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetch: vi.fn(),
    fetchApi: vi.fn(),
    consent: vi.fn(),
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
}));

vi.mock('next/navigation', () => ({ notFound: mocks.notFound, redirect: mocks.redirect }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock('next-auth/next', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'ro' }));
vi.mock('@/lib/competition-hosting', () => ({
    getCompetitionOrganizerDataConsent: mocks.consent,
}));
vi.mock('@/lib/page-messages', () => ({
    withMessages: (_namespaces: unknown, Route: unknown) => Route,
}));
vi.mock('@/lib/simulation', () => ({ fetchSimulationState: vi.fn() }));
vi.mock('@/lib/seo/page-metadata', () => ({ generateCompetitionMetadata: vi.fn() }));
vi.mock('@/lib/seo/structured-data', () => ({
    generateCompetitionSchema: vi.fn(),
    generateBreadcrumbSchema: vi.fn(),
}));
vi.mock('@/components/competition-details-with-onboarding', () => ({
    CompetitionDetailsWithOnboarding: () => null,
}));
vi.mock('@/components/join-competition', () => ({ JoinCompetition: () => null }));
vi.mock('@/components/platform-page-shell', () => ({
    PlatformEmptyState: () => null,
    PlatformPageHeader: () => null,
    PlatformPageShell: () => null,
}));
vi.mock('@/components/structured-data', () => ({ StructuredData: () => null }));
vi.mock('@/i18n/routing', () => ({ Link: () => null }));

import CompetitionDetailsPage, { generateMetadata } from './page';
import CompetitionJoinPage from './join/page';

describe('competition route ID validation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('fetch', mocks.fetch);
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.consent.mockResolvedValue(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it.each([
        'null',
        'undefined',
        'NaN',
        'preload',
        'Next.MetadataOutlet',
        'some-user',
        '0',
        '-1',
        '1.5',
        '1e3',
        ' 42',
        '42 ',
        '01',
        '9223372036854775808',
        '99999999999999999999',
    ])('returns 404 for %s without fetching or logging an error', async (id) => {
        const props = { params: Promise.resolve({ id }) };

        await expect(generateMetadata(props)).rejects.toThrow('NEXT_NOT_FOUND');
        await expect(CompetitionDetailsPage(props)).rejects.toThrow('NEXT_NOT_FOUND');
        await expect(CompetitionJoinPage(props)).rejects.toThrow('NEXT_NOT_FOUND');

        expect(mocks.notFound).toHaveBeenCalledTimes(3);
        expect(mocks.fetch).not.toHaveBeenCalled();
        expect(mocks.fetchApi).not.toHaveBeenCalled();
        expect(mocks.consent).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
    });

    it('never mounts the auto-join form for a private tester', async () => {
        mocks.fetchApi.mockResolvedValueOnce(Response.json({ testAccess: true, joined: false }));
        await expect(
            CompetitionJoinPage({ params: Promise.resolve({ id: '374' }) }),
        ).rejects.toThrow('NEXT_REDIRECT /ro/competitions/374?tab=problems');
        expect(mocks.fetchApi).toHaveBeenCalledTimes(1);
        expect(mocks.fetchApi).toHaveBeenCalledWith(
            'https://api.example.test/competitions/374/basic',
        );
    });

    it.each(['1', '374', '9007199254740993', '9223372036854775807'])(
        'preserves valid ID %s in metadata, details, leaderboard and join requests',
        async (id) => {
            const props = { params: Promise.resolve({ id }) };
            mocks.fetch.mockResolvedValue({ ok: false, status: 404 });
            mocks.fetchApi.mockImplementation(async (url: string) => ({
                ok: true,
                status: 200,
                json: async () =>
                    url.endsWith('/leaderboards')
                        ? { partialLeaderboard: [], completeLeaderboard: null }
                        : { id: 374, name: 'Competition', endTime: '2099-01-01T00:00:00Z' },
            }));

            await generateMetadata(props);
            await CompetitionDetailsPage(props);
            await CompetitionJoinPage(props);

            const url = `https://api.example.test/competitions/${id}`;
            expect(mocks.fetch).toHaveBeenCalledWith(url, expect.any(Object));
            expect(mocks.fetchApi.mock.calls.map(([requestUrl]) => requestUrl)).toEqual([
                url,
                `${url}/leaderboards`,
                `${url}/basic`,
            ]);
            expect(mocks.consent).toHaveBeenCalledTimes(2);
            expect(mocks.consent).toHaveBeenCalledWith(id);
            expect(mocks.notFound).not.toHaveBeenCalled();
        },
    );
});
