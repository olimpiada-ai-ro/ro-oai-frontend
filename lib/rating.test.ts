import { describe, expect, it } from 'vitest';

import { nextRatingTier, ratingTierOf } from '@/lib/rating';
import { formatSeason, seasonOf } from '@/lib/season-leaderboard';

describe('rating tiers', () => {
    it('match the backend thresholds', () => {
        expect(ratingTierOf(450)).toBe('PERCEPTRON');
        expect(ratingTierOf(699)).toBe('PERCEPTRON');
        expect(ratingTierOf(700)).toBe('NETWORK');
        expect(ratingTierOf(800)).toBe('NETWORK');
        expect(ratingTierOf(900)).toBe('ENSEMBLE');
        expect(ratingTierOf(1100)).toBe('TRANSFORMER');
        expect(ratingTierOf(1300)).toBe('SINGULARITY');
    });

    it('name the next tier to reach', () => {
        expect(nextRatingTier(812)).toEqual({ tier: 'ENSEMBLE', min: 900 });
        expect(nextRatingTier(1400)).toBeNull();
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
