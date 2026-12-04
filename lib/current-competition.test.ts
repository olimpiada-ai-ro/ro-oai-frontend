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
            isAnyCompetitionOngoing: true,
            // An older backend does not say why practice is closed.
            competitionModeScope: null,
            isProfileConfirmed: true,
            participantName: null,
            avatar: null,
            username: null,
            unavailable: false,
        });
    });

    it('keeps why practice is closed for the caller, and nothing when it is open', async () => {
        const answer = (body: object) =>
            mocks.fetchApi.mockResolvedValueOnce(
                new Response(JSON.stringify(body), { status: 200 }),
            );

        answer({ isAnyCompetitionOngoing: true, competitionModeScope: 'EVERYONE' });
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            competitionModeScope: 'EVERYONE',
        });
        answer({ isAnyCompetitionOngoing: true, competitionModeScope: 'PARTICIPANTS' });
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            competitionModeScope: 'PARTICIPANTS',
        });
        answer({ isAnyCompetitionOngoing: true, competitionModeScope: 'SOMETHING_NEW' });
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            competitionModeScope: null,
        });
        answer({ isAnyCompetitionOngoing: false, competitionModeScope: 'EVERYONE' });
        await expect(loadCurrentCompetitionState()).resolves.toMatchObject({
            isAnyCompetitionOngoing: false,
            competitionModeScope: null,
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
