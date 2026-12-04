'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { LeaderboardView } from '@/components/leaderboard-view';
import { PlatformSectionHeading } from '@/components/platform-page-shell';
import {
    fetchSeasonBoard,
    formatSeason,
    seasonOf,
    type SeasonBoard,
} from '@/lib/season-leaderboard';

/**
 * This season's leaderboard of one school or county (task T-12): its students, by the
 * points they earned since 1 September.
 */
export function SeasonLeaderboardSection(
    props:
        | { institutionId: number; countyId?: never }
        | { countyId: number; institutionId?: never },
) {
    const t = useTranslations('leaderboard.seasonSection');
    const { institutionId, countyId } = props;
    const [board, setBoard] = useState<SeasonBoard | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        setFailed(false);
        fetchSeasonBoard({ institutionId, countyId })
            .then((loaded) => {
                if (!cancelled) setBoard(loaded);
            })
            .catch((error: unknown) => {
                console.error('[SeasonLeaderboardSection] Failed to load:', error);
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [institutionId, countyId, attempt]);

    const season = formatSeason(board?.season ?? seasonOf(new Date()));
    return (
        <section className="mt-12 space-y-4" aria-labelledby="season-leaderboard-heading">
            <PlatformSectionHeading
                titleId="season-leaderboard-heading"
                title={t('title', { season })}
                description={institutionId ? t('institutionDescription') : t('countyDescription')}
            />
            {board && board.entries.length === 0 ? (
                <p className="border border-dashed border-[var(--platform-line-strong)] px-4 py-6 text-sm text-[var(--platform-ink-muted)]">
                    {t('empty')}
                </p>
            ) : (
                <LeaderboardView
                    leaderboard={board?.entries ?? []}
                    simple
                    identitySurface="GLOBAL_LEADERBOARD"
                    isLoading={!board && !failed}
                    error={failed ? t('error') : null}
                    onRetry={() => setAttempt((value) => value + 1)}
                    showRating
                />
            )}
        </section>
    );
}
