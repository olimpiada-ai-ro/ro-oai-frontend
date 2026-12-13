import { fetchPublicApi } from '@/lib/public-api';
import {
    normalizeIdentityPresentation,
    type IdentityPresentation,
} from '@/lib/identity-presentation';
import { isRatingTitle, type RatingTitle } from '@/lib/rating';

/** Someone among the first of a leaderboard. Mirrors the backend's `TopLeadersDtos`. */
type Leader = {
    place: number;
    userId: string;
    username: string;
    identityPresentation?: IdentityPresentation | null;
    avatar: string | null;
    avatarInitials: string | null;
    country: { code: string; name: string } | null;
};

export type LeadingCompetitor = Leader & { rating: number; title: RatingTitle };

export type LeadingSolver = Leader & { points: number; solved: number };

/** The first ten by rating and, apart from them, the first ten by points (task RT-12). */
export type TopLeaders = { competitors: LeadingCompetitor[]; solvers: LeadingSolver[] };

/** Fewer than this make no ranking worth showing. */
const FEWEST = 3;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readLeader(value: unknown): Leader | null {
    if (!isRecord(value)) return null;
    const { place, userId, username, avatar, avatarInitials, country } = value;
    if (typeof place !== 'number' || typeof userId !== 'string' || !userId) return null;
    if (typeof username !== 'string' || !username.trim()) return null;
    return {
        place,
        userId,
        username,
        identityPresentation:
            normalizeIdentityPresentation(value.identityPresentation) ?? undefined,
        avatar: typeof avatar === 'string' ? avatar : null,
        avatarInitials: typeof avatarInitials === 'string' ? avatarInitials : null,
        country:
            isRecord(country) && typeof country.code === 'string'
                ? { code: country.code, name: String(country.name ?? country.code) }
                : null,
    };
}

function readList<Entry>(value: unknown, read: (entry: unknown) => Entry | null): Entry[] {
    const list = Array.isArray(value)
        ? value.map(read).filter((entry): entry is Entry => entry !== null)
        : [];
    return list.length >= FEWEST ? list : [];
}

/** Reads the answer; null when neither list has enough to show. */
export function parseTopLeaders(data: unknown): TopLeaders | null {
    if (!isRecord(data)) return null;
    const competitors = readList(data.competitors, (entry) => {
        const leader = readLeader(entry);
        if (!leader || !isRecord(entry)) return null;
        return typeof entry.rating === 'number' && isRatingTitle(entry.title)
            ? { ...leader, rating: entry.rating, title: entry.title }
            : null;
    });
    const solvers = readList(data.solvers, (entry) => {
        const leader = readLeader(entry);
        if (!leader || !isRecord(entry) || typeof entry.points !== 'number') return null;
        return {
            ...leader,
            points: entry.points,
            solved: typeof entry.solved === 'number' ? entry.solved : 0,
        };
    });
    return competitors.length > 0 || solvers.length > 0 ? { competitors, solvers } : null;
}

/**
 * The first of both leaderboards, at most a minute old; null when they cannot be read, as
 * from a backend that does not have them yet.
 */
export async function fetchTopLeaders(): Promise<TopLeaders | null> {
    try {
        const res = await fetchPublicApi(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/leaderboard/top`,
            { next: { revalidate: 60 } },
        );
        return res.ok ? parseTopLeaders(await res.json()) : null;
    } catch (error) {
        console.error('[TopLeaders] Failed to load the first places:', error);
        return null;
    }
}
