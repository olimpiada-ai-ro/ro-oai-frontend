import { useEffect, useMemo, useState } from 'react';

import { fetchApi } from '@/lib/api';
import {
    parseRoundRatingChanges,
    type RoundRatingChange,
    type RoundRatingChanges,
} from '@/lib/rating';

/**
 * Whether a round is rated and what it changed in its participants' ratings (task
 * RT-06). Asked with the reader's session, since a private round answers its
 * participants only. Nothing is shown when the answer cannot be read: a backend from
 * before this endpoint, or a round the reader may not see.
 */
export function useRoundRatingChanges(competitionId: number | undefined): {
    round: RoundRatingChanges | null;
    /** The changes by user id, once the round counts; undefined before. */
    byUser: ReadonlyMap<string, RoundRatingChange> | undefined;
} {
    const [round, setRound] = useState<RoundRatingChanges | null>(null);

    useEffect(() => {
        if (competitionId === undefined) return;
        let cancelled = false;
        void (async () => {
            try {
                const res = await fetchApi(
                    `${process.env.NEXT_PUBLIC_API_BASE_URL}/competitions/${competitionId}/rating-changes`,
                );
                const parsed = res.ok ? parseRoundRatingChanges(await res.json()) : null;
                if (!cancelled) setRound(parsed);
            } catch (error) {
                console.error('[Rating] Failed to load the round’s rating changes:', error);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [competitionId]);

    const byUser = useMemo(
        () =>
            round?.counted && round.entries.length > 0
                ? new Map(round.entries.map((entry) => [entry.userId, entry]))
                : undefined,
        [round],
    );
    return { round, byUser };
}
