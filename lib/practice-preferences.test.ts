import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));

import { fetchPracticePreferences, updatePracticePreferences } from '@/lib/practice-preferences';

const URL = 'https://api.example.test/profile/preferences/practice';

describe('practice preferences', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.test';
    });

    it('reads the recap preference with the others (R-06)', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({
                weeklyDigest: true,
                digestAvailable: true,
                roundRecap: false,
                streakMode: 'WEEKLY',
            }),
        );

        await expect(fetchPracticePreferences()).resolves.toEqual({
            weeklyDigest: true,
            digestAvailable: true,
            roundRecap: false,
            streakMode: 'WEEKLY',
        });
        expect(mocks.fetchApi).toHaveBeenCalledWith(URL);
    });

    it('takes the recap as on when a server does not send it yet', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({ weeklyDigest: false, digestAvailable: true, streakMode: 'DAILY' }),
        );

        await expect(fetchPracticePreferences()).resolves.toMatchObject({ roundRecap: true });
    });

    it('saves only the recap preference when only that changes', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({
                weeklyDigest: false,
                digestAvailable: true,
                roundRecap: false,
                streakMode: 'DAILY',
            }),
        );

        await expect(updatePracticePreferences({ roundRecap: false })).resolves.toMatchObject({
            roundRecap: false,
        });
        const [url, init] = mocks.fetchApi.mock.calls[0];
        expect(url).toBe(URL);
        expect(init).toMatchObject({ method: 'PUT' });
        expect(JSON.parse(init.body)).toEqual({ roundRecap: false });
    });

    it('is null when the preferences cannot be loaded or saved', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.fetchApi.mockResolvedValueOnce(new Response('', { status: 500 }));
        await expect(fetchPracticePreferences()).resolves.toBeNull();
        mocks.fetchApi.mockRejectedValueOnce(new TypeError('offline'));
        await expect(updatePracticePreferences({ roundRecap: true })).resolves.toBeNull();
        logged.mockRestore();
    });
});
