import { fetchPublicApi } from '@/lib/public-api';
import type { GenericLeaderboardEntry } from '@/lib/types';

/** A season's leaderboard (task T-12). Mirrors `SeasonDtos.Board`. */
export type SeasonBoard = {
    /** Such as "2026-2027": 1 September to 1 September, Romanian time. */
    season: string;
    start: string;
    end: string;
    entries: GenericLeaderboardEntry[];
};

export type SeasonFilter = { institutionId?: number; countyId?: number; season?: string };

/** The season a date falls in, as the backend names it. */
export function seasonOf(date: Date): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Bucharest',
        year: 'numeric',
        month: 'numeric',
    }).formatToParts(date);
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const start = month >= 9 ? year : year - 1;
    return `${start}-${start + 1}`;
}

/** "2026-2027" as "2026–2027". */
export function formatSeason(season: string): string {
    return season.replace('-', '–');
}

/** A season's leaderboard, with the titles people carry in the reader's language. */
export async function fetchSeasonBoard(
    locale: string,
    filter: SeasonFilter = {},
): Promise<SeasonBoard> {
    const params = new URLSearchParams();
    if (filter.season) params.set('season', filter.season);
    if (filter.institutionId) params.set('institutionId', String(filter.institutionId));
    if (filter.countyId) params.set('countyId', String(filter.countyId));
    const query = params.toString();
    const res = await fetchPublicApi(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/leaderboard/season${query ? `?${query}` : ''}`,
        { headers: { 'accept-language': locale } },
    );
    if (!res.ok) {
        throw new Error(`Season leaderboard request failed with status ${res.status}`);
    }
    const board = (await res.json()) as SeasonBoard;
    return { ...board, entries: Array.isArray(board.entries) ? board.entries : [] };
}
