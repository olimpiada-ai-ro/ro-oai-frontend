import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
    formatRatingDelta,
    isRatingTitle,
    nextRatingTitle,
    parseRatingProfile,
    parseRoundRatingChanges,
    RATING_LADDER,
    RATING_TITLES,
    ratingTitleColor,
    ratingTitleGroups,
    ratingTitleOf,
    ratingTitleProgress,
} from '@/lib/rating';
import { formatSeason, seasonOf } from '@/lib/season-leaderboard';

describe('rating titles', () => {
    it('match the backend thresholds', () => {
        expect(RATING_LADDER).toEqual([
            { title: 'NOVICE', min: null },
            { title: 'APPRENTICE', min: 1200 },
            { title: 'PRACTITIONER', min: 1400 },
            { title: 'SPECIALIST', min: 1600 },
            { title: 'EXPERT', min: 1800 },
            { title: 'CANDIDATE_MASTER', min: 2000 },
            { title: 'MASTER', min: 2200 },
            { title: 'GRANDMASTER', min: 2400 },
        ]);
        expect(ratingTitleOf(0)).toBe('NOVICE');
        expect(ratingTitleOf(1199)).toBe('NOVICE');
        expect(ratingTitleOf(1200)).toBe('APPRENTICE');
        expect(ratingTitleOf(1999)).toBe('EXPERT');
        expect(ratingTitleOf(2000)).toBe('CANDIDATE_MASTER');
        expect(ratingTitleOf(2399)).toBe('MASTER');
        expect(ratingTitleOf(2400)).toBe('GRANDMASTER');
        expect(ratingTitleOf(3100)).toBe('GRANDMASTER');
    });

    it('name the next title to reach', () => {
        expect(nextRatingTitle(700)).toEqual({ title: 'APPRENTICE', min: 1200 });
        expect(nextRatingTitle(1200)).toEqual({ title: 'PRACTITIONER', min: 1400 });
        expect(nextRatingTitle(2399)).toEqual({ title: 'GRANDMASTER', min: 2400 });
        expect(nextRatingTitle(2400)).toBeNull();
    });

    it('say how far into a title a rating is', () => {
        expect(ratingTitleProgress(2113)).toEqual({
            title: 'CANDIDATE_MASTER',
            from: 2000,
            to: 2200,
            fraction: 0.565,
        });
        // A Novice counts from where everyone starts, and never below it.
        expect(ratingTitleProgress(1100)).toMatchObject({ from: 1000, to: 1200, fraction: 0.5 });
        expect(ratingTitleProgress(620)).toMatchObject({ title: 'NOVICE', fraction: 0 });
        // The highest title has no end.
        expect(ratingTitleProgress(2513)).toEqual({
            title: 'GRANDMASTER',
            from: 2400,
            to: null,
            fraction: 1,
        });
    });

    it('have a colour of their own on light and on dark paper', () => {
        const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
        const colors = RATING_TITLES.map((title) => {
            const name = ratingTitleColor(title).slice('var('.length, -1);
            const values = [...css.matchAll(new RegExp(`${name}: (#[0-9a-f]{6});`, 'g'))];
            expect(values, name).toHaveLength(2);
            return values.map(([, value]) => value).join(' ');
        });
        expect(new Set(colors).size).toBe(RATING_TITLES.length);
    });

    it('recognise only their own names', () => {
        expect(isRatingTitle('GRANDMASTER')).toBe(true);
        expect(isRatingTitle('TRANSFORMER')).toBe(false);
        expect(isRatingTitle(null)).toBe(false);
    });
});

describe('formatRatingDelta', () => {
    it('signs a change, with a real minus', () => {
        expect(formatRatingDelta(32)).toBe('+32');
        expect(formatRatingDelta(-18)).toBe('−18');
        expect(formatRatingDelta(0)).toBe('0');
    });
});

describe('parseRatingProfile', () => {
    const answer = {
        rating: 1399,
        title: 'APPRENTICE',
        peak: 1430,
        peakTitle: 'PRACTITIONER',
        contests: 2,
        history: [],
        place: 4,
        ratedStudents: 357,
        low: 1391,
        high: 1695,
        bestPerformance: 1757,
        start: 1000,
        tier: 'NETWORK',
    };

    it('reads a rating with its title', () => {
        expect(parseRatingProfile(answer)).toMatchObject({
            rating: 1399,
            title: 'APPRENTICE',
            place: 4,
            start: 1000,
        });
    });

    it('reads a student without a rating', () => {
        expect(
            parseRatingProfile({ rating: null, history: [], start: 1000, ratedStudents: 357 }),
        ).toMatchObject({ rating: null, title: null, place: null, contests: 0 });
    });

    it('takes the answer of a backend from before the titles as no answer', () => {
        // Its numbers are on another scale, where 874 is a good rating.
        expect(
            parseRatingProfile({
                rating: 874,
                tier: 'NETWORK',
                peak: 920,
                contests: 4,
                history: [],
            }),
        ).toBeNull();
        expect(parseRatingProfile({ ...answer, title: 'TRANSFORMER' })).toBeNull();
        expect(parseRatingProfile('nope')).toBeNull();
        expect(parseRatingProfile(null)).toBeNull();
    });
});

describe('parseRoundRatingChanges', () => {
    it('reads a round that counts and one that does not yet', () => {
        expect(
            parseRoundRatingChanges({
                competitionId: 18,
                rated: true,
                counted: true,
                weight: 0.5,
                entries: [{ userId: 'ana' }],
            }),
        ).toMatchObject({ competitionId: 18, rated: true, counted: true, weight: 0.5 });
        expect(
            parseRoundRatingChanges({ competitionId: 18, rated: true, entries: [] }),
        ).toMatchObject({ counted: false, weight: 1 });
    });

    it('ignores an answer of another shape', () => {
        expect(parseRoundRatingChanges({ status: 404 })).toBeNull();
        expect(parseRoundRatingChanges(null)).toBeNull();
    });
});

describe('seasons', () => {
    it('start on 1 September, Romanian time', () => {
        expect(seasonOf(new Date('2026-08-31T20:59:00Z'))).toBe('2025-2026');
        expect(seasonOf(new Date('2026-08-31T21:00:00Z'))).toBe('2026-2027');
        expect(seasonOf(new Date('2027-03-15T10:00:00Z'))).toBe('2026-2027');
        expect(formatSeason('2026-2027')).toBe('2026–2027');
    });
});

describe('the spread by title', () => {
    const spread = (distribution: { from: number; count: number }[], ratedStudents = 10) =>
        ratingTitleGroups({ distribution, ratedStudents, titles: [] });

    it('gives every title its columns, empty ones too', () => {
        const groups = spread([
            { from: 1000, count: 4 },
            { from: 1300, count: 5 },
            { from: 2200, count: 1 },
        ]);

        expect(groups.map(({ title }) => title)).toEqual(RATING_TITLES);
        expect(groups.map(({ steps }) => steps.map(({ from }) => from))).toEqual([
            [1000, 1100],
            [1200, 1300],
            [1400, 1500],
            [1600, 1700],
            [1800, 1900],
            [2000, 2100],
            [2200, 2300],
            [2400, 2500],
        ]);
        expect(groups.map(({ count }) => count)).toEqual([4, 5, 0, 0, 0, 0, 1, 0]);
        expect(groups.map(({ share }) => share)).toEqual([0.4, 0.5, 0, 0, 0, 0, 0.1, 0]);
    });

    it('reaches as low and as high as the ratings do', () => {
        const groups = spread([
            { from: 700, count: 1 },
            { from: 2700, count: 1 },
        ]);

        expect(groups[0].steps.map(({ from }) => from)).toEqual([700, 800, 900, 1000, 1100]);
        expect(groups[7].steps.map(({ from }) => from)).toEqual([2400, 2500, 2600, 2700]);
    });

    it('holds together with nobody on the board', () => {
        const groups = spread([], 0);
        expect(groups).toHaveLength(8);
        expect(
            groups.every(({ count, share, steps }) => !count && !share && steps.length > 0),
        ).toBe(true);
    });

    it('takes the counts the board gives', () => {
        const groups = ratingTitleGroups({
            distribution: [{ from: 1600, count: 2 }],
            ratedStudents: 4,
            titles: [{ title: 'SPECIALIST', from: 1600, count: 3 }],
        });
        expect(groups[3]).toMatchObject({ from: 1600, to: 1800, count: 3, share: 0.75 });
    });
});

describe('the next rated round', () => {
    const answer = { start: 1000, history: [], rating: null };
    const round = {
        competitionId: 38,
        name: 'Runda de iarnă',
        start: '2026-12-13T22:00:00Z',
        end: '2026-12-20T21:59:59Z',
    };

    it('comes with a rating, full unless it says otherwise', () => {
        expect(parseRatingProfile({ ...answer, nextRound: round })?.nextRound).toEqual({
            ...round,
            nameEn: null,
            weight: 1,
        });
        expect(
            parseRatingProfile({
                ...answer,
                nextRound: { ...round, nameEn: 'Winter', weight: 0.5 },
            })?.nextRound,
        ).toMatchObject({ nameEn: 'Winter', weight: 0.5 });
    });

    it('is left out when there is none, or it makes no sense', () => {
        for (const nextRound of [undefined, null, 'soon', { ...round, start: null }, {}]) {
            expect(parseRatingProfile({ ...answer, nextRound })?.nextRound).toBeNull();
        }
    });
});
