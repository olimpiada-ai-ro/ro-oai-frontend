/**
 * Property-Based Tests for Competition Sorting
 *
 * These tests use fast-check to verify correctness properties across
 * all possible inputs, ensuring the competition sorting logic is robust.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
    compareRunningCompetitions,
    sortCompetitions,
    getCompetitionStatus,
    hasLiveFinalScores,
    CompetitionWithHighlight,
} from './competition-utils';

/**
 * Arbitrary generator for CompetitionWithHighlight objects
 * Generates competitions with valid start/end times where end > start
 */
const arbitraryCompetition = (): fc.Arbitrary<CompetitionWithHighlight> => {
    // Use integer timestamps to avoid date overflow issues
    const minTimestamp = new Date('2022-01-01T00:00:00Z').getTime();
    const maxTimestamp = new Date('2026-12-31T00:00:00Z').getTime();

    return fc
        .record({
            startTimestamp: fc.integer({ min: minTimestamp, max: maxTimestamp }),
            durationDays: fc.integer({ min: 1, max: 30 }),
            highlighted: fc.boolean(),
            id: fc.nat({ max: 10000 }),
            name: fc.string({ minLength: 1, maxLength: 50 }),
        })
        .map(({ startTimestamp, durationDays, highlighted, id, name }) => {
            const startDate = new Date(startTimestamp);
            const endDate = new Date(startTimestamp + durationDays * 24 * 60 * 60 * 1000);
            return {
                id,
                name,
                startTime: startDate.toISOString(),
                endTime: endDate.toISOString(),
                competitionType: 'CLASSIC',
                joined: false,
                shortDescription: 'Test competition',
                highlighted,
            };
        });
};

/**
 * Arbitrary generator for a "now" date within the competition range
 */
const arbitraryNowDate = (): fc.Arbitrary<Date> => {
    const minTimestamp = new Date('2022-01-01T00:00:00Z').getTime();
    const maxTimestamp = new Date('2026-12-31T00:00:00Z').getTime();
    return fc.integer({ min: minTimestamp, max: maxTimestamp }).map((ts) => new Date(ts));
};

/**
 * Arbitrary generator for a list of competitions
 */
const arbitraryCompetitionList = (): fc.Arbitrary<CompetitionWithHighlight[]> => {
    return fc.array(arbitraryCompetition(), { minLength: 0, maxLength: 20 });
};

/**
 * Helper to check if a competition is finished at a given time
 */
function isFinished(competition: CompetitionWithHighlight, now: Date): boolean {
    return new Date(competition.endTime) < now;
}

describe('Competition Sorting - Property-Based Tests', () => {
    /**
     * Property 2: Competition List Sorting Order
     *
     * Property: For any list of competitions with varying highlighted flags, start times,
     * and end times, the sorted list should satisfy:
     * 1. The competitions in progress come first, then the upcoming ones, then the
     *    finished ones
     * 2. Among the competitions in progress, the one that ends first leads
     * 3. Among the upcoming competitions, the one that starts first leads
     * 4. Among finished competitions, they are sorted by start date descending
     *
     * The highlighted flag only breaks ties inside a state (see the edge cases).
     */
    describe('Property 2: Competition List Sorting Order', () => {
        it('should place all non-finished competitions before finished competitions', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);

                    // Find the first finished competition index
                    let firstFinishedIndex = -1;
                    for (let i = 0; i < sorted.length; i++) {
                        if (isFinished(sorted[i], now)) {
                            firstFinishedIndex = i;
                            break;
                        }
                    }

                    // If there are finished competitions, all competitions after the first
                    // finished one should also be finished
                    if (firstFinishedIndex !== -1) {
                        for (let i = firstFinishedIndex; i < sorted.length; i++) {
                            expect(isFinished(sorted[i], now)).toBe(true);
                        }
                    }
                }),
                { numRuns: 100 },
            );
        });

        it('should place the competitions in progress first, then the upcoming, then the finished', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);
                    const rank = { in_progress: 0, future: 1, finished: 2 } as const;
                    const ranks = sorted.map(
                        (c) => rank[getCompetitionStatus(c.startTime, c.endTime, now)],
                    );

                    for (let i = 1; i < ranks.length; i++) {
                        expect(ranks[i - 1]).toBeLessThanOrEqual(ranks[i]);
                    }
                }),
                { numRuns: 100 },
            );
        });

        it('should sort the competitions in progress by end date ascending (closing first)', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);
                    const running = sorted.filter(
                        (c) => getCompetitionStatus(c.startTime, c.endTime, now) === 'in_progress',
                    );

                    for (let i = 1; i < running.length; i++) {
                        const prevEnd = new Date(running[i - 1].endTime).getTime();
                        const currEnd = new Date(running[i].endTime).getTime();
                        expect(prevEnd).toBeLessThanOrEqual(currEnd);
                    }
                }),
                { numRuns: 100 },
            );
        });

        it('should sort the upcoming competitions by start date ascending (nearest first)', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);
                    const upcoming = sorted.filter(
                        (c) => getCompetitionStatus(c.startTime, c.endTime, now) === 'future',
                    );

                    for (let i = 1; i < upcoming.length; i++) {
                        const prevStart = new Date(upcoming[i - 1].startTime).getTime();
                        const currStart = new Date(upcoming[i].startTime).getTime();
                        expect(prevStart).toBeLessThanOrEqual(currStart);
                    }
                }),
                { numRuns: 100 },
            );
        });

        it('should sort finished competitions by start date descending (most recent first)', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);

                    // Get finished competitions
                    const finished = sorted.filter((c) => isFinished(c, now));

                    // Verify they are sorted by start date descending
                    for (let i = 1; i < finished.length; i++) {
                        const prevStart = new Date(finished[i - 1].startTime).getTime();
                        const currStart = new Date(finished[i].startTime).getTime();
                        expect(prevStart).toBeGreaterThanOrEqual(currStart);
                    }
                }),
                { numRuns: 100 },
            );
        });

        it('should not mutate the original array', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const originalOrder = competitions.map((c) => c.id);
                    sortCompetitions(competitions, now);
                    const afterSortOrder = competitions.map((c) => c.id);

                    expect(afterSortOrder).toEqual(originalOrder);
                }),
                { numRuns: 100 },
            );
        });

        it('should preserve all competitions (no items lost or duplicated)', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sorted = sortCompetitions(competitions, now);

                    expect(sorted.length).toBe(competitions.length);

                    // Check all original competitions are in the sorted result
                    const originalIds = new Set(competitions.map((c) => c.id));
                    const sortedIds = new Set(sorted.map((c) => c.id));

                    expect(sortedIds.size).toBe(originalIds.size);
                    for (const id of originalIds) {
                        expect(sortedIds.has(id)).toBe(true);
                    }
                }),
                { numRuns: 100 },
            );
        });
    });

    /**
     * Feature: highlighted-competitions, Property 3: Sorting Idempotence
     * Validates: Requirements 2.4
     *
     * Property: For any list of competitions, applying the sort function twice
     * should produce the same result as applying it once.
     */
    describe('Property 3: Sorting Idempotence', () => {
        it('should produce the same result when applied twice', () => {
            fc.assert(
                fc.property(arbitraryCompetitionList(), arbitraryNowDate(), (competitions, now) => {
                    const sortedOnce = sortCompetitions(competitions, now);
                    const sortedTwice = sortCompetitions(sortedOnce, now);

                    // The order should be identical
                    expect(sortedTwice.map((c) => c.id)).toEqual(sortedOnce.map((c) => c.id));
                }),
                { numRuns: 100 },
            );
        });

        it('should produce the same result when applied multiple times', () => {
            fc.assert(
                fc.property(
                    arbitraryCompetitionList(),
                    arbitraryNowDate(),
                    fc.integer({ min: 2, max: 5 }),
                    (competitions, now, times) => {
                        let result = sortCompetitions(competitions, now);
                        const firstSortIds = result.map((c) => c.id);

                        for (let i = 1; i < times; i++) {
                            result = sortCompetitions(result, now);
                        }

                        expect(result.map((c) => c.id)).toEqual(firstSortIds);
                    },
                ),
                { numRuns: 100 },
            );
        });
    });

    /**
     * Unit tests for getCompetitionStatus helper function
     */
    describe('getCompetitionStatus', () => {
        it('should return "future" when now is before start time', () => {
            const now = new Date('2024-01-01T00:00:00Z');
            const startTime = '2024-06-01T00:00:00Z';
            const endTime = '2024-06-15T00:00:00Z';

            expect(getCompetitionStatus(startTime, endTime, now)).toBe('future');
        });

        it('should return "in_progress" when now is between start and end time', () => {
            const now = new Date('2024-06-10T00:00:00Z');
            const startTime = '2024-06-01T00:00:00Z';
            const endTime = '2024-06-15T00:00:00Z';

            expect(getCompetitionStatus(startTime, endTime, now)).toBe('in_progress');
        });

        it('should return "finished" when now is after end time', () => {
            const now = new Date('2024-07-01T00:00:00Z');
            const startTime = '2024-06-01T00:00:00Z';
            const endTime = '2024-06-15T00:00:00Z';

            expect(getCompetitionStatus(startTime, endTime, now)).toBe('finished');
        });
    });

    describe('hasLiveFinalScores', () => {
        it('enables live complete scores only for casual competitions', () => {
            expect(hasLiveFinalScores('CASUAL')).toBe(true);
            expect(hasLiveFinalScores('CLASSIC')).toBe(false);
        });

        it('keeps the classic hidden-score policy for rolling or malformed responses', () => {
            expect(hasLiveFinalScores(undefined)).toBe(false);
            expect(hasLiveFinalScores(null)).toBe(false);
            expect(hasLiveFinalScores('UNKNOWN' as never)).toBe(false);
        });
    });

    /**
     * Unit tests for edge cases
     */
    describe('Edge Cases', () => {
        it('should handle empty competition list', () => {
            const result = sortCompetitions([], new Date());
            expect(result).toEqual([]);
        });

        it('should handle single competition', () => {
            const competition: CompetitionWithHighlight = {
                id: 1,
                name: 'Test',
                startTime: '2024-06-01T00:00:00Z',
                endTime: '2024-06-15T00:00:00Z',
                competitionType: 'CLASSIC',
                joined: false,
                shortDescription: 'Test',
                highlighted: true,
            };

            const result = sortCompetitions([competition], new Date('2024-06-10T00:00:00Z'));
            expect(result).toHaveLength(1);
            expect(result[0].id).toBe(1);
        });

        const make = (
            id: number,
            startTime: string,
            endTime: string,
            overrides: Partial<CompetitionWithHighlight> = {},
        ): CompetitionWithHighlight => ({
            id,
            name: `Competition ${id}`,
            startTime,
            endTime,
            competitionType: 'CLASSIC',
            joined: false,
            shortDescription: 'Test',
            highlighted: false,
            ...overrides,
        });

        it('lists a round that runs now above highlighted ones that have not started', () => {
            const now = new Date('2026-12-09T00:00:00Z');
            const competitions = [
                make(40, '2026-12-27T22:00:00Z', '2027-01-03T21:59:59Z'),
                make(38, '2026-12-13T22:00:00Z', '2026-12-20T21:59:59Z', { highlighted: true }),
                make(37, '2026-12-06T22:00:00Z', '2026-12-13T21:59:59Z'),
                make(29, '2026-08-21T06:00:00Z', '2026-08-21T08:00:00Z'),
            ];

            expect(sortCompetitions(competitions, now).map(({ id }) => id)).toEqual([
                37, 38, 40, 29,
            ]);
        });

        it('leads with the round that closes first, before an arena open for months', () => {
            // The list of 9 December 2026: a week-long round beside two training arenas
            // that the administrators highlighted in August.
            const now = new Date('2026-12-09T00:00:00Z');
            const competitions = [
                make(31, '2026-08-13T13:25:00Z', '2026-12-31T21:59:00Z', { highlighted: true }),
                make(32, '2026-08-13T13:25:00Z', '2026-12-31T21:59:00Z', { highlighted: true }),
                make(37, '2026-12-06T22:00:00Z', '2026-12-13T21:59:59Z'),
                make(38, '2026-12-13T22:00:00Z', '2026-12-20T21:59:59Z'),
            ];

            expect(sortCompetitions(competitions, now).map(({ id }) => id)).toEqual([
                37, 31, 32, 38,
            ]);
        });

        it('breaks a tie between running competitions: joined, then highlighted, then newer', () => {
            const now = new Date('2026-06-10T00:00:00Z');
            const end = '2026-06-15T00:00:00Z';
            const competitions = [
                make(1, '2026-06-01T00:00:00Z', end),
                make(2, '2026-06-05T00:00:00Z', end),
                make(3, '2026-06-01T00:00:00Z', end, { highlighted: true }),
                make(4, '2026-06-01T00:00:00Z', end, { joined: true }),
            ];

            expect(sortCompetitions(competitions, now).map(({ id }) => id)).toEqual([4, 3, 2, 1]);
            expect([...competitions].sort(compareRunningCompetitions).map(({ id }) => id)).toEqual([
                4, 3, 2, 1,
            ]);
        });

        it('counts the moment of the start and the moment of the end as running', () => {
            const start = '2026-06-01T00:00:00Z';
            const end = '2026-06-15T00:00:00Z';
            const upcoming = make(2, '2026-07-01T00:00:00Z', '2026-07-02T00:00:00Z');

            for (const moment of [start, end]) {
                expect(
                    sortCompetitions([upcoming, make(1, start, end)], new Date(moment)).map(
                        ({ id }) => id,
                    ),
                ).toEqual([1, 2]);
            }
        });
    });
});
