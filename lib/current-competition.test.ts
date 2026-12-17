import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));

import {
    loadCurrentCompetitionState,
    UNAVAILABLE_COMPETITION_STATE,
} from '@/lib/current-competition';

describe('current competition state', () => {
    beforeEach(() => {
        mocks.fetchApi.mockReset();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('normalizes a successful response', async () => {
        mocks.fetchApi.mockResolvedValue(
            new Response(
                JSON.stringify({ isAnyCompetitionOngoing: true, isProfileConfirmed: true }),
                { status: 200 },
            ),
        );

        await expect(loadCurrentCompetitionState()).resolves.toEqual({
            testAccess: false,
            identityPresentation: null,
            isAnyCompetitionOngoing: true,
            isProfileConfirmed: true,
            participantName: null,
            avatar: null,
            username: null,
            unavailable: false,
        });
    });

    it('uses the server presentation independently of competition access', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({
                testAccess: false,
                identityPresentation: {
                    badgeIcon: 'SHIELD_CHECK',
                    title: { name: 'Mentor', color: 'GREEN' },
                    usernameStyle: { color: 'GREEN' },
                },
            }),
        );
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            identityPresentation: {
                badgeIcon: 'SHIELD_CHECK',
                title: { name: 'Mentor' },
                usernameStyle: { color: 'GREEN' },
            },
            testAccess: false,
        });
    });

    it('keeps test access separate from global competition mode', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({ isAnyCompetitionOngoing: true, testAccess: true }),
        );
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            testAccess: true,
            isAnyCompetitionOngoing: true,
            identityPresentation: null,
        });
    });

    it('degrades to the neutral state when the backend errors', async () => {
        mocks.fetchApi.mockResolvedValue(new Response('down', { status: 503 }));

        await expect(loadCurrentCompetitionState()).resolves.toEqual(UNAVAILABLE_COMPETITION_STATE);
    });

    it('degrades to the neutral state when the request throws or the body is invalid', async () => {
        mocks.fetchApi.mockRejectedValueOnce(new Error('ECONNRESET'));
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({ unavailable: true });

        mocks.fetchApi.mockResolvedValueOnce(new Response('<html>', { status: 200 }));
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({ unavailable: true });
    });
});
