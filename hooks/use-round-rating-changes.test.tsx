import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchApi: vi.fn() }));
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));

import { useRoundRatingChanges } from '@/hooks/use-round-rating-changes';

const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });

describe('useRoundRatingChanges', () => {
    beforeEach(() => mocks.fetchApi.mockReset());

    it('gives a counted round’s changes by student', async () => {
        mocks.fetchApi.mockResolvedValue(
            answer({
                competitionId: 18,
                rated: true,
                counted: true,
                weight: 1,
                entries: [{ userId: 'ana', delta: 74 }],
            }),
        );
        const { result } = renderHook(() => useRoundRatingChanges(18));

        await waitFor(() => expect(result.current.byUser?.get('ana')).toMatchObject({ delta: 74 }));
        expect(result.current.round).toMatchObject({ rated: true, counted: true });
        expect(mocks.fetchApi).toHaveBeenCalledExactlyOnceWith(
            expect.stringMatching(/\/competitions\/18\/rating-changes$/),
        );
    });

    it('says that a round ahead is rated, without changes', async () => {
        mocks.fetchApi.mockResolvedValue(
            answer({ competitionId: 37, rated: true, counted: false, weight: 0.5, entries: [] }),
        );
        const { result } = renderHook(() => useRoundRatingChanges(37));

        await waitFor(() =>
            expect(result.current.round).toMatchObject({ rated: true, weight: 0.5 }),
        );
        expect(result.current.byUser).toBeUndefined();
    });

    it('shows nothing for a round it may not see, or a backend without ratings per round', async () => {
        mocks.fetchApi.mockResolvedValue(answer({ status: 403 }, false));
        const { result } = renderHook(() => useRoundRatingChanges(21));

        await waitFor(() => expect(mocks.fetchApi).toHaveBeenCalled());
        expect(result.current).toEqual({ round: null, byUser: undefined });
    });

    it('asks nothing without a round', () => {
        renderHook(() => useRoundRatingChanges(undefined));
        expect(mocks.fetchApi).not.toHaveBeenCalled();
    });
});
