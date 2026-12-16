/**
 * The message that says a new level was reached. Half a second after an achievement arrives the
 * level is asked for again, and whatever changed the list of achievements in that half second
 * used to call the question off for good.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const around = vi.hoisted(() => ({
    userId: 'ana' as string | null,
    achievements: [] as { id: string; dismissed: boolean }[],
    levels: {} as Record<string, number>,
}));
const announce = vi.hoisted(() => vi.fn());
const fetchUserLevel = vi.hoisted(() =>
    vi.fn(async (userId: string) => ({ level: around.levels[userId], totalXp: 0 })),
);

vi.mock('next-auth/react', () => ({
    useSession: () =>
        around.userId
            ? { status: 'authenticated', data: { id: around.userId } }
            : { status: 'unauthenticated', data: null },
}));
vi.mock('@/components/achievements/achievement-notification-provider', () => ({
    useAchievementNotifications: () => ({ notifications: around.achievements }),
}));
vi.mock('@/components/level/level-notification-provider', () => ({
    useLevelNotifications: () => ({ addLevelUpNotification: announce }),
}));
vi.mock('@/lib/level/api', () => ({ fetchUserLevel }));

import { useLevelUpIntegration } from '@/hooks/use-level-up-integration';

const first = { id: 'first-problem', dismissed: false };
const second = { id: 'ten-problems', dismissed: false };
const closed = (achievement: typeof first) => ({ ...achievement, dismissed: true });

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('the level-up message', () => {
    let rerender: () => void;

    /** A new list, also when it holds the same achievements, as the provider hands it out. */
    const listIs = (...achievements: (typeof first)[]) => {
        around.achievements = achievements;
        rerender();
    };

    beforeEach(async () => {
        vi.useFakeTimers();
        around.userId = 'ana';
        around.achievements = [];
        around.levels = { ana: 4, dan: 11 };
        ({ rerender } = renderHook(() => useLevelUpIntegration()));
        await pass(1_000);
        fetchUserLevel.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('comes half a second after the achievement that brought the level', async () => {
        around.levels.ana = 5;
        listIs(first);

        await pass(499);
        expect(fetchUserLevel).not.toHaveBeenCalled();
        await pass(1);

        expect(announce).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ previousLevel: 4, newLevel: 5 }),
        );
    });

    // React computes the list a second time when the provider's reset for the account, queued
    // while the page wakes up, is done only after the achievement has come.
    it('comes when the same achievements are handed out again before that', async () => {
        around.levels.ana = 5;
        listIs(first);
        await pass(300);
        listIs(first);
        await pass(500);

        expect(announce).toHaveBeenCalledOnce();
    });

    it('comes when the achievement is closed before that', async () => {
        around.levels.ana = 5;
        listIs(first);
        await pass(300);
        listIs(closed(first));
        await pass(500);

        expect(announce).toHaveBeenCalledOnce();
    });

    it('comes when an earlier achievement closes itself just after the new one', async () => {
        listIs(first);
        await pass(4_800);
        around.levels.ana = 5;
        listIs(first, second);
        await pass(200);
        listIs(closed(first), second);
        await pass(500);

        expect(announce).toHaveBeenCalledOnce();
    });

    it('comes when the new achievement takes the place of a closed one', async () => {
        listIs(first);
        await pass(500);
        around.levels.ana = 5;
        listIs(closed(first), second);
        await pass(500);

        expect(announce).toHaveBeenCalledOnce();
    });

    it('is one message for two achievements in a row, asked for after the second', async () => {
        around.levels.ana = 5;
        listIs(first);
        await pass(300);
        around.levels.ana = 6;
        listIs(first, second);
        await pass(499);
        expect(fetchUserLevel).not.toHaveBeenCalled();
        await pass(5_000);

        expect(fetchUserLevel).toHaveBeenCalledOnce();
        expect(announce).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ previousLevel: 4, newLevel: 6 }),
        );
    });

    it('is never repeated, whatever happens to the list afterwards', async () => {
        around.levels.ana = 5;
        listIs(first);
        await pass(500);
        listIs(first);
        await pass(1_000);
        listIs(closed(first));
        await pass(1_000);
        listIs();
        await pass(1_000);

        expect(fetchUserLevel).toHaveBeenCalledOnce();
        expect(announce).toHaveBeenCalledOnce();
    });

    it('does not come without a new level', async () => {
        listIs(first);
        await pass(5_000);

        expect(fetchUserLevel).toHaveBeenCalledOnce();
        expect(announce).not.toHaveBeenCalled();
    });

    it('is called off by signing out, and the next account starts from its own level', async () => {
        around.levels.ana = 5;
        listIs(first);
        await pass(300);
        // The list is emptied only after everybody has heard that the account is gone.
        around.userId = null;
        listIs(first);
        listIs();
        await pass(5_000);
        expect(fetchUserLevel).not.toHaveBeenCalled();

        around.userId = 'dan';
        listIs();
        await pass(1_000);
        around.levels.dan = 12;
        listIs(first);
        await pass(500);

        expect(announce).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ previousLevel: 11, newLevel: 12 }),
        );
    });

    it('does not come when the answer arrives after signing out', async () => {
        fetchUserLevel.mockImplementationOnce(
            () => new Promise((resolve) => setTimeout(resolve, 2_000, { level: 5, totalXp: 0 })),
        );
        listIs(first);
        await pass(1_000);
        expect(fetchUserLevel).toHaveBeenCalledOnce();
        around.userId = null;
        listIs();
        await pass(5_000);

        expect(announce).not.toHaveBeenCalled();
    });
});
