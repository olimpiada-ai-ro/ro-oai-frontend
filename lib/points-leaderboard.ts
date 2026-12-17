import { fetchPublicApi } from '@/lib/public-api';
import type { GenericLeaderboardEntry } from '@/lib/types';

/** The all-time leaderboard, by the points from problems. */
export async function fetchPointsLeaderboard(
    locale: string,
    init: Parameters<typeof fetchPublicApi>[1] = {},
): Promise<GenericLeaderboardEntry[]> {
    const response = await fetchPublicApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/leaderboard`, {
        ...init,
        headers: { 'accept-language': locale },
    });
    if (!response.ok) {
        throw new Error(`Leaderboard request failed with status ${response.status}`);
    }
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as GenericLeaderboardEntry[]) : [];
}
