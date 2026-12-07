import { describe, expect, it } from 'vitest';

import { getMetricOrder } from '@/lib/problem-ranking';
import type { ProblemRanking } from '@/lib/types';

const byMetric: ProblemRanking = {
    metricName: 'RMSE',
    metricDirection: 'MINIMIZE',
    publicRanking: 'SCORE',
    finalRanking: 'METRIC',
    shownRanking: 'METRIC',
};

describe('getMetricOrder', () => {
    it('follows the direction of the metric that orders the board', () => {
        expect(getMetricOrder({ ranking: byMetric })).toBe('ascending');
        expect(getMetricOrder({ ranking: { ...byMetric, metricDirection: 'MAXIMIZE' } })).toBe(
            'descending',
        );
    });

    it('says nothing about a board that is ordered by points', () => {
        expect(getMetricOrder({ ranking: { ...byMetric, shownRanking: 'SCORE' } })).toBeUndefined();
        // A server that does not know about rankings yet.
        expect(getMetricOrder({})).toBeUndefined();
        expect(getMetricOrder({ ranking: null })).toBeUndefined();
    });
});
