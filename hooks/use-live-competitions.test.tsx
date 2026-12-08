import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LiveCompetition } from '@/lib/live-competitions';

const mocks = vi.hoisted(() => ({
    live: [] as LiveCompetition[],
    serverNow: null as string | null,
}));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ liveCompetitions: mocks.live, serverNow: mocks.serverNow }),
}));

import { useLiveCompetitions, useServerClock } from '@/hooks/use-live-competitions';

const round = (id: number, endTime: string): LiveCompetition => ({
    id,
    name: `Runda ${id}`,
    description: '',
    startTime: '2026-12-06T22:00:00Z',
    endTime,
    joined: false,
});

describe('useLiveCompetitions', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('starts from the moment the server rendered at', () => {
        // A fresh value: the clock offset is kept per rendered page.
        mocks.serverNow = '2026-12-09T00:00:00.000Z';
        mocks.live = [round(37, '2026-12-13T21:59:59Z')];
        vi.setSystemTime(new Date('2026-12-09T00:00:02.000Z'));

        const { result } = renderHook(() => useLiveCompetitions());

        expect(result.current.live.map(({ id }) => id)).toEqual([37]);
    });

    it('drops a competition when it ends while the page stays open', () => {
        mocks.serverNow = '2026-12-13T21:58:00.000Z';
        mocks.live = [round(37, '2026-12-13T21:59:59Z'), round(31, '2026-12-31T21:59:00Z')];
        vi.setSystemTime(new Date('2026-12-13T21:58:01.000Z'));

        const { result } = renderHook(() => useLiveCompetitions());
        expect(result.current.live.map(({ id }) => id)).toEqual([37, 31]);

        act(() => {
            vi.advanceTimersByTime(3 * 60_000);
        });

        expect(result.current.live.map(({ id }) => id)).toEqual([31]);
    });

    it('has nothing to show without the server’s clock', () => {
        mocks.serverNow = null;
        mocks.live = [round(37, '2099-01-01T00:00:00Z')];

        const { result } = renderHook(() => useLiveCompetitions());

        expect(result.current.live).toEqual([]);
    });
});

describe('useServerClock', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('does not trust a device whose clock is hours off', () => {
        // The device says it is three hours later than the server does.
        vi.setSystemTime(new Date('2026-12-10T03:00:00.000Z'));
        const serverNow = '2026-12-10T00:00:00.000Z';

        const { result } = renderHook(() => useServerClock(serverNow));
        expect(result.current).toBe(new Date(serverNow).getTime());

        act(() => {
            vi.advanceTimersByTime(60_000);
        });

        // One minute later by the server's clock, not three hours and one minute.
        expect(result.current).toBe(new Date('2026-12-10T00:01:00.000Z').getTime());
    });

    it('follows a device whose clock is about right', () => {
        vi.setSystemTime(new Date('2026-12-11T00:00:05.000Z'));
        const serverNow = '2026-12-11T00:00:00.000Z';

        const { result } = renderHook(() => useServerClock(serverNow));

        act(() => {
            vi.advanceTimersByTime(30_000);
        });

        expect(result.current).toBe(new Date('2026-12-11T00:00:35.000Z').getTime());
    });

    it('stays at zero without a server time', () => {
        const { result } = renderHook(() => useServerClock(null));

        expect(result.current).toBe(0);
    });
});
