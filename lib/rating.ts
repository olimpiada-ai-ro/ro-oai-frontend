import { fetchPublicApi } from '@/lib/public-api';

/** The rating's titles (task RT-02), lowest first. Mirrors the backend's `RatingTitle`. */
export const RATING_TITLES = [
    'NOVICE',
    'APPRENTICE',
    'PRACTITIONER',
    'SPECIALIST',
    'EXPERT',
    'CANDIDATE_MASTER',
    'MASTER',
    'GRANDMASTER',
] as const;

export type RatingTitle = (typeof RATING_TITLES)[number];

/** What every student is shown before their first rated round. */
export const RATING_START = 1000;

/** A title every this many points, from the first threshold up. */
export const RATING_STEP = 200;

const FIRST_THRESHOLD = 1200;

/** Each title with the lowest rating that holds it; Novice has none. */
export const RATING_LADDER: readonly { title: RatingTitle; min: number | null }[] =
    RATING_TITLES.map((title, index) => ({
        title,
        min: index === 0 ? null : FIRST_THRESHOLD + (index - 1) * RATING_STEP,
    }));

export function isRatingTitle(value: unknown): value is RatingTitle {
    return typeof value === 'string' && (RATING_TITLES as readonly string[]).includes(value);
}

export function ratingTitleIndex(title: RatingTitle): number {
    return RATING_TITLES.indexOf(title);
}

export function ratingTitleOf(rating: number): RatingTitle {
    let found: RatingTitle = 'NOVICE';
    for (const { title, min } of RATING_LADDER) {
        if (min !== null && rating >= min) found = title;
    }
    return found;
}

/** The next title and the rating it starts at, or null at the top. */
export function nextRatingTitle(rating: number): { title: RatingTitle; min: number } | null {
    for (const { title, min } of RATING_LADDER) {
        if (min !== null && min > rating) return { title, min };
    }
    return null;
}

/**
 * Where a rating stands inside its title: the title's range and the share of it covered.
 * Novice counts from the start value, and Grandmaster, which has no end, is always full.
 */
export function ratingTitleProgress(rating: number): {
    title: RatingTitle;
    from: number;
    to: number | null;
    fraction: number;
} {
    const title = ratingTitleOf(rating);
    const from = RATING_LADDER[ratingTitleIndex(title)].min ?? RATING_START;
    const next = nextRatingTitle(rating);
    if (!next) return { title, from, to: null, fraction: 1 };
    const fraction = Math.min(1, Math.max(0, (rating - from) / (next.min - from)));
    return { title, from, to: next.min, fraction };
}

/** The CSS colour of a title, defined for light and dark in `globals.css`. */
export function ratingTitleColor(title: RatingTitle): string {
    return `var(--rating-${title.toLowerCase().replace('_', '-')})`;
}

/** A change as people read it: "+32", "−18" (a real minus sign) or "0". */
export function formatRatingDelta(delta: number): string {
    return delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : '0';
}

/** One rated round in a student's history. Mirrors `RatingDtos.Change`. */
export type RatingChange = {
    competitionId: number;
    competitionName: string;
    competitionNameEn: string | null;
    date: string;
    /** The start value for a student's first rated round. */
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
    rank: number;
    fieldSize: number;
    /** The rating at which the student's place would have been exactly the expected one. */
    performance: number;
    titleBefore: RatingTitle | null;
    titleAfter: RatingTitle;
    first: boolean;
    /** The range the student's level is likely in, after the round. */
    low: number;
    high: number;
    /** 1 for a full round, less for a casual one. */
    weight: number;
    score: number | null;
};

/** A public rated round that is under way or still to come. Mirrors `RatingDtos.RatedRound`. */
export type RatedRound = {
    competitionId: number;
    name: string;
    nameEn: string | null;
    start: string;
    end: string;
    /** 1 for a full round, less for a casual one. */
    weight: number;
};

/** A student's rating; `rating` is null before their first rated round. */
export type RatingProfile = {
    rating: number | null;
    title: RatingTitle | null;
    peak: number | null;
    peakTitle: RatingTitle | null;
    contests: number;
    history: RatingChange[];
    /** The place among rated students on leaderboards; null for a student who is not on them. */
    place: number | null;
    ratedStudents: number;
    low: number | null;
    high: number | null;
    bestPerformance: number | null;
    start: number;
    /** The rated round to take part in next, or null without one. */
    nextRound: RatedRound | null;
};

/** A student on the rating board. Mirrors `RatingDtos.BoardEntry`. */
export type RatingBoardEntry = {
    place: number;
    userId: string;
    username: string;
    avatar: string | null;
    avatarInitials: string | null;
    country: { code: string; name: string; nameRo?: string | null; flagEmoji?: string } | null;
    level: number | null;
    identityPresentation: unknown;
    rating: number;
    title: RatingTitle;
    contests: number;
    lastDelta: number;
    peak: number;
};

export type RatingBoard = {
    ratedStudents: number;
    entries: RatingBoardEntry[];
    /** Students per 100 points, from the lowest rating to the highest. */
    distribution: { from: number; count: number }[];
    titles: { title: RatingTitle; from: number; count: number }[];
    /** The rated round to take part in next, or null without one. */
    nextRound: RatedRound | null;
};

/** A participant's change in one round. Mirrors `RatingDtos.RoundChange`. */
export type RoundRatingChange = {
    userId: string;
    rank: number;
    performance: number;
    /** Null for a student's first rated round. */
    ratingBefore: number | null;
    ratingAfter: number;
    delta: number;
    titleBefore: RatingTitle | null;
    titleAfter: RatingTitle;
};

export type RoundRatingChanges = {
    competitionId: number;
    /** Marked as rated, which is known before the round starts. */
    rated: boolean;
    /** True once the round's results are part of the rating. */
    counted: boolean;
    weight: number;
    entries: RoundRatingChange[];
};

function parseRatedRound(data: unknown): RatedRound | null {
    if (!data || typeof data !== 'object') return null;
    const round = data as Partial<RatedRound>;
    if (!round.competitionId || !round.name || !round.start || !round.end) return null;
    return {
        competitionId: round.competitionId,
        name: round.name,
        nameEn: round.nameEn ?? null,
        start: round.start,
        end: round.end,
        weight: typeof round.weight === 'number' ? round.weight : 1,
    };
}

/**
 * Reads a rating answer. A backend from before the titles answers without them: its
 * numbers are on another scale, so that answer counts as no answer.
 */
export function parseRatingProfile(data: unknown): RatingProfile | null {
    if (!data || typeof data !== 'object') return null;
    const profile = data as Partial<RatingProfile>;
    if (typeof profile.start !== 'number' || !Array.isArray(profile.history)) return null;
    if (profile.rating != null && !isRatingTitle(profile.title)) return null;
    return {
        rating: profile.rating ?? null,
        title: profile.title ?? null,
        peak: profile.peak ?? null,
        peakTitle: profile.peakTitle ?? null,
        contests: profile.contests ?? 0,
        history: profile.history,
        place: profile.place ?? null,
        ratedStudents: profile.ratedStudents ?? 0,
        low: profile.low ?? null,
        high: profile.high ?? null,
        bestPerformance: profile.bestPerformance ?? null,
        start: profile.start,
        nextRound: parseRatedRound(profile.nextRound),
    };
}

/**
 * The rating board, with the titles people carry in the reader's language; throws when it
 * cannot be loaded, so that the view can offer a retry.
 */
export async function fetchRatingBoard(
    locale: string,
    init: Parameters<typeof fetchPublicApi>[1] = {},
): Promise<RatingBoard> {
    const res = await fetchPublicApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ratings`, {
        ...init,
        headers: { 'accept-language': locale },
    });
    if (!res.ok) throw new Error(`Rating board request failed with status ${res.status}`);
    const board = (await res.json()) as RatingBoard;
    if (
        !Array.isArray(board?.entries) ||
        !Array.isArray(board.distribution) ||
        !Array.isArray(board.titles)
    ) {
        throw new Error('Rating board answer has an unexpected shape');
    }
    return { ...board, nextRound: parseRatedRound(board.nextRound) };
}

/** The width of a step of the board's spread, in points. */
const SPREAD_STEP = 100;

/** One title's part of the spread of the ratings. */
export type RatingTitleGroup = {
    title: RatingTitle;
    /** The title's lowest rating; null for Novice, which has none. */
    from: number | null;
    /** Where the next title starts; null for the highest one. */
    to: number | null;
    count: number;
    /** The share of everyone on the board, from 0 to 1. */
    share: number;
    steps: { from: number; count: number }[];
};

/**
 * The spread of the ratings, title by title. Every title gets at least one step, empty
 * when nobody is there, so that the way to the highest title is always in view.
 */
export function ratingTitleGroups(
    board: Pick<RatingBoard, 'distribution' | 'titles' | 'ratedStudents'>,
): RatingTitleGroup[] {
    const counts = new Map(board.distribution.map(({ from, count }) => [from, count]));
    const topStart = RATING_LADDER[RATING_LADDER.length - 1].min ?? FIRST_THRESHOLD;
    const lowest = Math.min(FIRST_THRESHOLD - SPREAD_STEP, ...counts.keys());
    // The highest title has no end: it gets as much room as the others.
    const highest = Math.max(topStart + RATING_STEP - SPREAD_STEP, ...counts.keys());
    return RATING_LADDER.map(({ title, min }, index) => {
        const to = RATING_LADDER[index + 1]?.min ?? null;
        const end = to ?? highest + SPREAD_STEP;
        const steps: { from: number; count: number }[] = [];
        for (let from = min ?? lowest; from < end; from += SPREAD_STEP) {
            steps.push({ from, count: counts.get(from) ?? 0 });
        }
        const count =
            board.titles.find((entry) => entry.title === title)?.count ??
            steps.reduce((sum, step) => sum + step.count, 0);
        return {
            title,
            from: min,
            to,
            count,
            share: board.ratedStudents > 0 ? count / board.ratedStudents : 0,
            steps,
        };
    });
}

/** Whether a round's answer carries rating changes to show. */
export function parseRoundRatingChanges(data: unknown): RoundRatingChanges | null {
    if (!data || typeof data !== 'object') return null;
    const changes = data as Partial<RoundRatingChanges>;
    if (typeof changes.rated !== 'boolean' || !Array.isArray(changes.entries)) return null;
    return {
        competitionId: Number(changes.competitionId),
        rated: changes.rated,
        counted: changes.counted === true,
        weight: typeof changes.weight === 'number' ? changes.weight : 1,
        entries: changes.entries,
    };
}
