import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetchApi: vi.fn(),
    fetchPublicApi: vi.fn(),
    getSession: vi.fn(),
}));

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));
vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));
vi.mock('@/lib/auth', () => ({ getSession: mocks.getSession }));

import {
    isPromotedWhileRunning,
    loadRunningCompetitions,
    selectLiveCompetitions,
    selectRunningCompetitions,
    toLiveCompetition,
} from '@/lib/live-competitions-server';
import type { CompetitionUserListResponse } from '@/lib/types';

const NOW = new Date('2026-12-09T00:00:00Z');

function competition(
    overrides: Partial<CompetitionUserListResponse> = {},
): CompetitionUserListResponse {
    return {
        id: 37,
        name: 'ONIA Winter-Warmup #1',
        startTime: '2026-12-06T22:00:00Z',
        endTime: '2026-12-13T21:59:59Z',
        competitionType: 'CASUAL',
        joined: false,
        shortDescription: 'Etichete încurcate, date lipsă și o prognoză buclucașă.',
        highlighted: false,
        ...overrides,
    };
}

/** The public list of 9 December 2026, in the backend's order (newest start first). */
const catalog = [
    competition({ id: 40, startTime: '2026-12-27T22:00:00Z', endTime: '2027-01-03T21:59:59Z' }),
    competition({ id: 38, startTime: '2026-12-13T22:00:00Z', endTime: '2026-12-20T21:59:59Z' }),
    competition({ id: 37 }),
    competition({ id: 29, startTime: '2026-08-21T06:00:00Z', endTime: '2026-08-21T08:00:00Z' }),
    competition({
        id: 31,
        name: 'IOAI 2026 — Individual Contest — Ziua 1 · Antrenament',
        nameEn: 'IOAI 2026 — Individual Contest — Day 1 Practice',
        shortDescriptionEn: 'Continue practicing the three official Day 1 tasks.',
        startTime: '2026-08-13T13:25:00Z',
        endTime: '2026-12-31T21:59:00Z',
        highlighted: true,
    }),
    competition({
        id: 32,
        startTime: '2026-08-13T13:25:00Z',
        endTime: '2026-12-31T21:59:00Z',
        highlighted: true,
    }),
];

describe('which competitions are promoted while they run', () => {
    it('takes the ones in progress and nothing else', () => {
        expect(selectRunningCompetitions(catalog, NOW).map(({ id }) => id)).toEqual([37, 31, 32]);
    });

    it('leads with the round that closes first, not with the highlighted arenas', () => {
        // The complaint of 8 December 2026: the week's round was nowhere in sight while two
        // arenas highlighted in August led every list.
        expect(selectRunningCompetitions(catalog, NOW)[0].id).toBe(37);
    });

    it('puts the caller’s own competition first when two end together', () => {
        const running = selectRunningCompetitions(
            [...catalog, competition({ id: 50, joined: true, endTime: '2026-12-31T21:59:00Z' })],
            NOW,
        );

        expect(running.map(({ id }) => id)).toEqual([37, 50, 31, 32]);
    });

    it('includes a private competition the caller takes part in, which the list holds', () => {
        const classRound = competition({
            id: 61,
            name: 'Concursul clasei a X-a',
            joined: true,
            startTime: '2026-12-08T22:00:00Z',
            endTime: '2026-12-09T02:00:00Z',
        });

        expect(selectRunningCompetitions([...catalog, classRound], NOW)[0].id).toBe(61);
    });

    it('leaves out fixtures, and competitions the caller was disabled in or disqualified from', () => {
        const hidden = [
            competition({ id: 71, name: 'Smoke test [NOT A REAL COMPETITION]' }),
            competition({ id: 72, joined: true, disabled: true }),
            competition({ id: 73, joined: true, disqualified: true }),
        ];

        expect(hidden.some((entry) => isPromotedWhileRunning(entry, NOW))).toBe(false);
        expect(
            selectRunningCompetitions([...hidden, competition()], NOW).map(({ id }) => id),
        ).toEqual([37]);
    });

    it('counts a competition once, even if the list repeats it', () => {
        expect(selectRunningCompetitions([competition(), competition()], NOW)).toHaveLength(1);
    });

    it('follows the clock: nothing before the start, nothing after the end', () => {
        expect(
            selectRunningCompetitions([competition()], new Date('2026-12-06T21:59:59Z')),
        ).toEqual([]);
        expect(
            selectRunningCompetitions([competition()], new Date('2026-12-13T22:00:00Z')),
        ).toEqual([]);
    });
});

describe('toLiveCompetition', () => {
    it('carries what the cards and the notice show', () => {
        expect(toLiveCompetition(competition({ joined: true }), 'ro')).toEqual({
            id: 37,
            name: 'ONIA Winter-Warmup #1',
            description: 'Etichete încurcate, date lipsă și o prognoză buclucașă.',
            startTime: '2026-12-06T22:00:00Z',
            endTime: '2026-12-13T21:59:59Z',
            joined: true,
        });
    });

    it('uses the reader’s language where the competition has it', () => {
        const live = selectLiveCompetitions(catalog, 'en', NOW);

        expect(live.find(({ id }) => id === 31)).toMatchObject({
            name: 'IOAI 2026 — Individual Contest — Day 1 Practice',
            description: 'Continue practicing the three official Day 1 tasks.',
        });
        // No English name: the Romanian one stays.
        expect(live.find(({ id }) => id === 37)?.name).toBe('ONIA Winter-Warmup #1');
    });

    it('does not repeat the name as the summary', () => {
        expect(
            toLiveCompetition(competition({ shortDescription: 'ONIA Winter-Warmup #1' }), 'ro')
                .description,
        ).toBe('');
    });
});

describe('loadRunningCompetitions', () => {
    const page = (content: CompetitionUserListResponse[]) =>
        new Response(
            JSON.stringify({
                content,
                page: { size: 100, number: 0, totalElements: content.length, totalPages: 1 },
            }),
            { status: 200 },
        );

    beforeEach(() => {
        mocks.fetchApi.mockReset();
        mocks.fetchPublicApi.mockReset();
        mocks.getSession.mockReset();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it('asks the backend only for the competitions in progress', async () => {
        mocks.getSession.mockResolvedValue({ accessToken: 'token' });
        mocks.fetchApi.mockResolvedValue(page([catalog[2]]));

        await loadRunningCompetitions();

        const url = new URL(String(mocks.fetchApi.mock.calls[0][0]));
        expect(url.origin + url.pathname).toBe('https://api.example.test/competitions');
        expect(url.searchParams.getAll('status')).toEqual(['IN_PROGRESS']);
        expect(url.searchParams.get('page')).toBe('0');
    });

    it('filters by time itself, for a backend that does not know the filter yet', async () => {
        // The backend of 8 December 2026 ignores `status` and answers with everything.
        mocks.getSession.mockResolvedValue({ accessToken: 'token' });
        mocks.fetchApi.mockResolvedValue(page(catalog));

        const result = await loadRunningCompetitions();

        expect(result.unavailable).toBe(false);
        expect(result.competitions.map(({ id }) => id)).toEqual([37, 31, 32]);
    });

    it('sends a signed-in caller’s token, so that their own competitions come too', async () => {
        mocks.getSession.mockResolvedValue({ accessToken: 'token' });
        mocks.fetchApi.mockResolvedValue(page([]));

        await loadRunningCompetitions();

        expect(mocks.fetchApi).toHaveBeenCalledTimes(1);
        expect(mocks.fetchPublicApi).not.toHaveBeenCalled();
    });

    it('shares one answer between visitors for half a minute', async () => {
        mocks.getSession.mockResolvedValue(null);
        mocks.fetchPublicApi.mockResolvedValue(page([catalog[2]]));

        const result = await loadRunningCompetitions();

        expect(result.competitions.map(({ id }) => id)).toEqual([37]);
        expect(mocks.fetchApi).not.toHaveBeenCalled();
        expect(mocks.fetchPublicApi.mock.calls[0][1]).toMatchObject({ next: { revalidate: 30 } });
    });

    it('gives the request a deadline, because every page waits for it', async () => {
        mocks.getSession.mockResolvedValue(null);
        mocks.fetchPublicApi.mockResolvedValue(page([]));

        await loadRunningCompetitions();

        expect(mocks.fetchPublicApi.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it.each([
        [
            'an error status',
            () => mocks.fetchApi.mockResolvedValue(new Response('', { status: 503 })),
        ],
        ['a network failure', () => mocks.fetchApi.mockRejectedValue(new Error('timeout'))],
        [
            'a body that is not a page',
            () => mocks.fetchApi.mockResolvedValue(new Response('{"oops":true}', { status: 200 })),
        ],
    ])('shows nothing instead of failing the page on %s', async (_name, arrange) => {
        mocks.getSession.mockResolvedValue({ accessToken: 'token' });
        arrange();

        const result = await loadRunningCompetitions();

        expect(result.competitions).toEqual([]);
    });

    it('reports that the list could not be loaded', async () => {
        mocks.getSession.mockResolvedValue({ accessToken: 'token' });
        mocks.fetchApi.mockRejectedValue(new Error('down'));

        await expect(loadRunningCompetitions()).resolves.toEqual({
            competitions: [],
            unavailable: true,
        });
    });

    it('lets a sign-out redirect through', async () => {
        const redirect = Object.assign(new Error('NEXT_REDIRECT'), {
            digest: 'NEXT_REDIRECT;replace;/logout;307;',
        });
        mocks.getSession.mockResolvedValue({ accessToken: 'expired' });
        mocks.fetchApi.mockRejectedValue(redirect);

        await expect(loadRunningCompetitions()).rejects.toBe(redirect);
    });
});
