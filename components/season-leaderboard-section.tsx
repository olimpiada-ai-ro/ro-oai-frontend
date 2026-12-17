'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { LeaderboardView } from '@/components/leaderboard-view';
import { PlatformSectionHeading } from '@/components/platform-page-shell';
import {
    fetchSeasonBoard,
    formatSeason,
    seasonOf,
    type SeasonBoard,
} from '@/lib/season-leaderboard';

type SeasonLeaderboardSectionProps = (
    { institutionId: number; countyId?: never } | { countyId: number; institutionId?: never }
) & {
    /**
     * The board as the server read it, so that the page's HTML holds it. Without it,
     * or when the server could not read it, the browser reads it.
     */
    initialBoard?: SeasonBoard | null;
};

/**
 * This season's leaderboard of one school or county (task T-12): its students, by the
 * points they earned since 1 September.
 */
export function SeasonLeaderboardSection(props: SeasonLeaderboardSectionProps) {
    const t = useTranslations('leaderboard.seasonSection');
    const locale = useLocale();
    const { institutionId, countyId, initialBoard = null } = props;
    const [board, setBoard] = useState<SeasonBoard | null>(initialBoard);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    // A refreshed page (after joining or leaving the school) brings the server's new board.
    const [serverBoard, setServerBoard] = useState(initialBoard);
    if (initialBoard !== serverBoard) {
        setServerBoard(initialBoard);
        if (initialBoard) setBoard(initialBoard);
    }
    const fromServer = initialBoard !== null;

    useEffect(() => {
        // The server read it: only a retry reads it again.
        if (fromServer && attempt === 0) return;
        let cancelled = false;
        setFailed(false);
        fetchSeasonBoard(locale, { institutionId, countyId })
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
    }, [locale, institutionId, countyId, attempt, fromServer]);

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
