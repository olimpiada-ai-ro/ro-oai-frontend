import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchPublicApi: vi.fn() }));

vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));

import { fetchTopLeaders, parseTopLeaders } from '@/lib/top-leaders';

const person = (place: number, over: Record<string, unknown> = {}) => ({
    place,
    userId: `id-${place}`,
    username: `user${place}`,
    avatar: null,
    avatarInitials: 'U',
    country: { code: 'RO', name: 'Romania' },
    publicProfile: true,
    ...over,
});
const competitor = (place: number, over = {}) =>
    person(place, { rating: 2300 - place, title: 'MASTER', ...over });
const solver = (place: number, over = {}) =>
    person(place, { points: 1000.5, solved: 12, level: 7, ...over });
const three = (make: (place: number, over?: object) => object, over = {}) =>
    [1, 2, 3].map((place) => make(place, over));

describe('the first of the leaderboards', () => {
    beforeEach(() => mocks.fetchPublicApi.mockReset());

    it('carries safe display styles through both lists without accepting arbitrary styles', () => {
        const identityPresentation = {
            title: { name: 'Platform staff', color: 'CYAN' },
            usernameStyle: { color: 'custom-style' },
            badgeIcon: 'SHIELD_CHECK',
        };
        const leaders = parseTopLeaders({
            competitors: three(competitor, { identityPresentation }),
            solvers: three(solver, { identityPresentation }),
        });
        for (const person of [leaders?.competitors[0], leaders?.solvers[1]]) {
            expect(person?.identityPresentation).toMatchObject({
                ...identityPresentation,
                usernameStyle: { color: 'DEFAULT' },
            });
        }
    });

    it('are read with what the home page shows', () => {
        const leaders = parseTopLeaders({
            competitors: three(competitor),
            solvers: three(solver),
        });
        expect(leaders?.competitors[0]).toEqual({
            place: 1,
            userId: 'id-1',
            username: 'user1',
            avatar: null,
            avatarInitials: 'U',
            country: { code: 'RO', name: 'Romania' },
            rating: 2299,
            title: 'MASTER',
        });
        expect(leaders?.solvers[2]).toMatchObject({ place: 3, points: 1000.5, solved: 12 });
    });

    it('leave out whoever makes no sense, and a list with too few', () => {
        expect(
            parseTopLeaders({ competitors: three(competitor), solvers: [solver(1), solver(2)] }),
        ).toMatchObject({ competitors: [{}, {}, {}], solvers: [] });
        for (const over of [{ rating: '2300' }, { title: 'EMPEROR' }, { username: ' ' }]) {
            expect(
                parseTopLeaders({ competitors: three(competitor, over), solvers: [] }),
            ).toBeNull();
        }
        for (const data of [null, 'no', [], {}, { competitors: 'all', solvers: {} }]) {
            expect(parseTopLeaders(data)).toBeNull();
        }
    });

    it('are missing, not an error, when they cannot be read', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        // A backend that does not have them yet, then one that does not answer.
        mocks.fetchPublicApi.mockResolvedValueOnce({ ok: false, json: async () => ({}) });
        expect(await fetchTopLeaders()).toBeNull();
        mocks.fetchPublicApi.mockRejectedValueOnce(new Error('timeout'));
        expect(await fetchTopLeaders()).toBeNull();

        mocks.fetchPublicApi.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ competitors: three(competitor), solvers: [] }),
        });
        expect((await fetchTopLeaders())?.competitors).toHaveLength(3);
        expect(mocks.fetchPublicApi).toHaveBeenLastCalledWith(
            expect.stringMatching(/\/leaderboard\/top$/),
            { next: { revalidate: 60 } },
        );
    });
});
