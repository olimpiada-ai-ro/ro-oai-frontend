import { describe, expect, it } from 'vitest';

import { localizeProblemSet, nextProblemInSet, solvedPercent } from '@/lib/problem-sets';
import type { Problem } from '@/lib/types';

const set = {
    title: 'ONIA 2026 – Etapa locală',
    titleEn: 'ONIA 2026 – Local stage',
    description: 'Problemele etapei locale.',
    descriptionEn: null,
};

function problem(id: number, progressStatus: Problem['progressStatus']): Problem {
    return {
        id,
        title: `Problema ${id}`,
        shortDescription: '',
        difficulty: 'Easy',
        author: 'Autor',
        lastAttemptedScore: null,
        partialTopScore: 0,
        subtasks: null,
        isInOngoingCompetition: false,
        selectedSubmissionIds: [],
        metricPreference: 'BIGGER_IS_BETTER',
        progressStatus,
    };
}

describe('problem sets (task T-06)', () => {
    it('shows Romanian text in Romanian and English elsewhere, falling back to Romanian', () => {
        expect(localizeProblemSet(set, 'ro')).toEqual({
            title: 'ONIA 2026 – Etapa locală',
            description: 'Problemele etapei locale.',
        });
        expect(localizeProblemSet(set, 'de')).toEqual({
            title: 'ONIA 2026 – Local stage',
            description: 'Problemele etapei locale.',
        });
    });

    it('continues with the first problem not solved yet', () => {
        expect(
            nextProblemInSet([
                problem(1, 'SOLVED'),
                problem(2, 'IMPROVABLE'),
                problem(3, 'UNATTEMPTED'),
            ])?.id,
        ).toBe(2);
        expect(nextProblemInSet([problem(1, 'SOLVED')])).toBeNull();
    });

    it('rounds the solved share', () => {
        expect(solvedPercent({ solved: 1, improvable: 0, attempted: 0, total: 3 })).toBe(33);
        expect(solvedPercent({ solved: 0, improvable: 0, attempted: 0, total: 0 })).toBe(0);
    });
});
