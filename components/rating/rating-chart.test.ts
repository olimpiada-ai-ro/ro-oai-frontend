import { describe, expect, it } from 'vitest';

import {
    ratingChartBands,
    ratingChartPoints,
    ratingChartScale,
} from '@/components/rating/rating-chart';
import type { RatingChange } from '@/lib/rating';

const change = (over: Partial<RatingChange>): RatingChange => ({
    competitionId: 1,
    competitionName: 'Runda',
    competitionNameEn: null,
    date: '2026-02-14T10:00:00Z',
    ratingBefore: 1000,
    ratingAfter: 1402,
    delta: 402,
    rank: 62,
    fieldSize: 217,
    performance: 1718,
    titleBefore: null,
    titleAfter: 'PRACTITIONER',
    first: true,
    low: 1449,
    high: 1863,
    weight: 1,
    score: 200,
    ...over,
});

describe('ratingChartPoints', () => {
    it('starts where everyone starts, then follows the rounds', () => {
        const points = ratingChartPoints(
            [change({}), change({ competitionId: 2, ratingAfter: 1727, performance: 2133 })],
            1000,
        );
        expect(points.map((point) => point.rating)).toEqual([1000, 1402, 1727]);
        expect(points[0]).toMatchObject({ performance: null, range: null, change: null });
        expect(points[1]).toMatchObject({ performance: 1718, range: [1449, 1863] });
        expect(points.map((point) => point.index)).toEqual([0, 1, 2]);
    });

    it('is empty without rounds', () => {
        expect(ratingChartPoints([], 1000)).toEqual([]);
    });
});

describe('ratingChartScale', () => {
    it('steps by titles and keeps the next one in view', () => {
        expect(ratingChartScale([1000, 1402])).toEqual({
            domain: [800, 1600],
            ticks: [800, 1000, 1200, 1400, 1600],
        });
        // At 2113 the Grandmaster band is still on the chart.
        expect(ratingChartScale([1000, 2113, 2335]).domain).toEqual([800, 2600]);
        expect(ratingChartScale([]).domain).toEqual([800, 1200]);
    });
});

describe('ratingChartBands', () => {
    it('cuts the titles to what the chart shows', () => {
        expect(ratingChartBands([800, 1600])).toEqual([
            { title: 'NOVICE', from: 800, to: 1200 },
            { title: 'APPRENTICE', from: 1200, to: 1400 },
            { title: 'PRACTITIONER', from: 1400, to: 1600 },
        ]);
        expect(ratingChartBands([2200, 2800]).map((band) => band.title)).toEqual([
            'MASTER',
            'GRANDMASTER',
        ]);
    });
});
