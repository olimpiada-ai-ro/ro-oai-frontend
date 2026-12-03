import { describe, expect, it } from 'vitest';

import { parseStarterProblemIds, selectStarterProblems } from '@/lib/starter-problems';

function problem(
    id: number,
    overrides: { lastAttemptedScore?: number | null; competitionName?: string } = {},
) {
    return { id, lastAttemptedScore: null, ...overrides };
}

describe('starter problem selection', () => {
    it('parses configured ids, ignoring blanks, invalid values and duplicates', () => {
        expect(parseStarterProblemIds(' 3, 5,abc,,20,5,-1,2.5 ')).toEqual([3, 5, 20]);
        expect(parseStarterProblemIds(undefined)).toEqual([]);
    });

    it('defaults to the oldest easy problems and skips fixture competitions', () => {
        const easy = [
            problem(344),
            problem(20),
            problem(5),
            problem(3),
            problem(2, { competitionName: 'Test competition [NOT A REAL COMPETITION]' }),
        ];

        expect(selectStarterProblems(easy, []).map((p) => p.id)).toEqual([3, 5, 20]);
    });

    it('keeps the configured order and drops ids that are not available', () => {
        const easy = [problem(3), problem(5), problem(20), problem(21)];

        expect(selectStarterProblems(easy, [21, 999, 3]).map((p) => p.id)).toEqual([21, 3]);
    });

    it('leaves out problems the student already scored on', () => {
        const easy = [
            problem(3, { lastAttemptedScore: 0.91 }),
            problem(5),
            problem(20),
            problem(21),
        ];

        expect(selectStarterProblems(easy, []).map((p) => p.id)).toEqual([5, 20, 21]);
    });
});
