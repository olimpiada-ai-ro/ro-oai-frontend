import { fetchPublicApi } from '@/lib/public-api';

/** The rating tiers (task T-11), lowest first. Mirrors `RatingTier`. */
export type RatingTier = 'PERCEPTRON' | 'NETWORK' | 'ENSEMBLE' | 'TRANSFORMER' | 'SINGULARITY';

export const RATING_TIERS: readonly { tier: RatingTier; min: number }[] = [
    { tier: 'PERCEPTRON', min: Number.NEGATIVE_INFINITY },
    { tier: 'NETWORK', min: 700 },
    { tier: 'ENSEMBLE', min: 900 },
    { tier: 'TRANSFORMER', min: 1100 },
    { tier: 'SINGULARITY', min: 1300 },
];

export function ratingTierOf(rating: number): RatingTier {
    let found: RatingTier = 'PERCEPTRON';
    for (const { tier, min } of RATING_TIERS) {
        if (rating >= min) found = tier;
    }
    return found;
}

/** The next tier and the rating it starts at, or null at the top. */
export function nextRatingTier(rating: number): { tier: RatingTier; min: number } | null {
    return RATING_TIERS.find(({ min }) => min > rating) ?? null;
}

/** One rated round in a student's history. Mirrors `RatingDtos.Change`. */
export type RatingChange = {
    competitionId: number;
    competitionName: string;
    competitionNameEn: string | null;
    date: string;
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
    rank: number;
    fieldSize: number;
};

/** A student's rating; `rating` is null before their first rated round. */
export type RatingProfile = {
    rating: number | null;
    tier: RatingTier | null;
    peak: number | null;
    contests: number;
    history: RatingChange[];
};

/** A public profile's rating, or null when it cannot be loaded. */
export async function fetchRatingProfile(profileIdentifier: string): Promise<RatingProfile | null> {
    try {
        const res = await fetchPublicApi(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/profile/${encodeURIComponent(profileIdentifier)}/rating`,
        );
        return res.ok ? ((await res.json()) as RatingProfile) : null;
    } catch (error) {
        console.error('[Rating] Failed to load the rating:', error);
        return null;
    }
}
