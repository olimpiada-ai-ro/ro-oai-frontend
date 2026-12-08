'use client';

import { useEffect, useMemo, useState } from 'react';

import { useCompetitionData } from '@/components/competition-data-provider';
import { stillRunning, type LiveCompetition } from '@/lib/live-competitions';

/** The labels count days and hours, so twice a minute keeps them right. */
const TICK_MS = 30_000;
/** A device clock this close to the server's is trusted as it is. */
const TRUSTED_CLOCK_DRIFT_MS = 60_000;

const MAX_REMEMBERED_PAGES = 64;

const clockOffsets = new Map<string, number>();

/**
 * How far the device's clock is from the server's, measured once per rendered page: the
 * first time the browser sees that page's `serverNow`. A component that mounts again
 * later with the same value must not take the time that passed since for clock drift.
 */
function getClockOffset(serverNow: string, serverNowMs: number): number {
    const known = clockOffsets.get(serverNow);
    if (known !== undefined) return known;

    const drift = serverNowMs - Date.now();
    const offset = Math.abs(drift) <= TRUSTED_CLOCK_DRIFT_MS ? 0 : drift;
    // One entry per page rendered in this tab; a tab kept open for days must not hoard them.
    if (clockOffsets.size >= MAX_REMEMBERED_PAGES) clockOffsets.clear();
    clockOffsets.set(serverNow, offset);
    return offset;
}

/**
 * The server's time, kept moving in the browser. The first render uses exactly the
 * moment the server rendered at, so both produce the same markup; after that the clock
 * follows the device, corrected when the device's clock is plainly wrong.
 */
export function useServerClock(serverNow: string | null | undefined, tickMs = TICK_MS): number {
    const serverNowMs = serverNow ? new Date(serverNow).getTime() : Number.NaN;
    const [now, setNow] = useState(() => (Number.isFinite(serverNowMs) ? serverNowMs : 0));

    useEffect(() => {
        if (!serverNow || !Number.isFinite(serverNowMs)) return;

        const offset = getClockOffset(serverNow, serverNowMs);
        const tick = () => setNow(Date.now() + offset);

        tick();
        const interval = window.setInterval(tick, tickMs);
        const onVisible = () => {
            if (document.visibilityState === 'visible') tick();
        };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [serverNow, serverNowMs, tickMs]);

    return now;
}

/**
 * The competitions that run now, for the header and the notice under it. They come with
 * the page; one that ends while the page stays open leaves the list by itself.
 */
export function useLiveCompetitions(): { live: LiveCompetition[]; now: number } {
    const { liveCompetitions, serverNow } = useCompetitionData();
    const now = useServerClock(serverNow);

    const live = useMemo(
        () => (serverNow ? stillRunning(liveCompetitions ?? [], now) : []),
        [liveCompetitions, now, serverNow],
    );

    return { live, now };
}
