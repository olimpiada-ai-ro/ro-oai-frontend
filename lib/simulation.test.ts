import { describe, expect, it } from 'vitest';

import {
    formatCountdown,
    remainingMs,
    showsSimulationCard,
    type SimulationState,
} from '@/lib/simulation';

const base: SimulationState = {
    competitionId: 12,
    eligible: true,
    reason: null,
    durationMinutes: 365,
    officialParticipants: 217,
    serverTime: '2026-12-03T10:00:00Z',
    running: null,
    finished: [],
    runningElsewhereCompetitionId: null,
};

describe('simulation timer (task T-07)', () => {
    it('counts down on the server clock', () => {
        const endsAt = '2026-12-03T12:00:00Z';
        const browserNow = Date.parse('2026-12-03T10:00:00Z');
        expect(remainingMs(endsAt, browserNow, 0)).toBe(2 * 3600 * 1000);
        // A browser clock 5 minutes behind the server does not add 5 minutes.
        expect(remainingMs(endsAt, browserNow - 5 * 60_000, 5 * 60_000)).toBe(2 * 3600 * 1000);
        expect(remainingMs(endsAt, Date.parse('2026-12-03T13:00:00Z'), 0)).toBe(0);
    });

    it('formats hours, minutes and seconds', () => {
        expect(formatCountdown(2 * 3600_000 + 5 * 60_000 + 9_000)).toBe('2:05:09');
        expect(formatCountdown(4 * 60_000 + 59_000)).toBe('4:59');
        expect(formatCountdown(500)).toBe('0:01');
    });

    it('shows the card for eligible rounds, rounds awaiting results and running simulations', () => {
        expect(showsSimulationCard(base)).toBe(true);
        expect(showsSimulationCard({ ...base, eligible: false, reason: 'RESULTS_NOT_FINAL' })).toBe(
            true,
        );
        expect(showsSimulationCard({ ...base, eligible: false, reason: 'TOO_LONG' })).toBe(false);
        expect(showsSimulationCard(null)).toBe(false);
    });
});
