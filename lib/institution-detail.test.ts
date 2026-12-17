import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadInstitution, parseInstitutionId } from '@/lib/institution-detail';

const school = {
    id: 2060,
    name: 'Colegiul Național „Ion Creangă”',
    type: 'LICEU',
    county: { id: 47, name: 'Sector 4', code: 'S4' },
    country: { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
    address: 'Cuza Vodă, nr. 51',
    description: null,
    website: null,
    memberCount: 2,
    autoApproveRequests: true,
    moderators: [
        {
            id: 1,
            userId: 'u-1',
            username: 'profesor',
            email: 'profesor@example.com',
            assignedAt: '2026-10-01T09:00:00',
        },
    ],
    createdAt: '2025-11-16T21:38:55',
};

function answer(status: number, body: unknown) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

describe('a school read for its page on the server', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        vi.stubGlobal('fetch', fetchMock);
        fetchMock.mockReset();
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('reads the school without the visitor session, its dates read and no email kept', async () => {
        fetchMock.mockResolvedValue(answer(200, school));

        const loaded = await loadInstitution(2060);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(String(url)).toBe('https://api.example.test/institutions/2060');
        expect(new Headers(init.headers).has('authorization')).toBe(false);
        expect(init.cache).toBe('no-store');
        expect(loaded.kind).toBe('found');
        if (loaded.kind !== 'found') return;
        expect(loaded.institution.name).toBe(school.name);
        expect(loaded.institution.createdAt).toBeInstanceOf(Date);
        expect(loaded.institution.moderators?.[0].assignedAt).toBeInstanceOf(Date);
        expect(loaded.institution.moderators?.[0]).not.toHaveProperty('email');
    });

    it('takes the API answer for a missing school, 400 "not found", as not found', async () => {
        fetchMock.mockResolvedValue(
            answer(400, {
                errorCode: null,
                publicErrorMessage: 'Institution with id 99999999 not found',
            }),
        );
        expect(await loadInstitution(99999999)).toEqual({ kind: 'not-found' });

        fetchMock.mockResolvedValue(answer(404, {}));
        expect(await loadInstitution(99999998)).toEqual({ kind: 'not-found' });
    });

    it('tells a failure apart from a missing school', async () => {
        fetchMock.mockResolvedValue(answer(400, { publicErrorMessage: 'Bad request' }));
        expect(await loadInstitution(1)).toEqual({ kind: 'error' });

        fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));
        expect(await loadInstitution(2)).toEqual({ kind: 'error' });

        fetchMock.mockResolvedValue(new Response('not json', { status: 200 }));
        expect(await loadInstitution(3)).toEqual({ kind: 'error' });

        fetchMock.mockRejectedValue(new TypeError('fetch failed'));
        expect(await loadInstitution(4)).toEqual({ kind: 'error' });
    });
});

describe('the school id of an address', () => {
    it('takes digits only, above zero', () => {
        expect(parseInstitutionId('2060')).toBe(2060);
        expect(parseInstitutionId('02060')).toBe(2060);
        for (const id of ['0', '-3', '1.5', 'abc', '0x10', '1e3', ' 5', '', '1234567890123456']) {
            expect(parseInstitutionId(id), id).toBeNull();
        }
    });
});
