'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useFormatter, useTranslations } from 'next-intl';

import { BoardHeading } from '@/components/board-heading';
import { LeaderboardTracks } from '@/components/leaderboard-tracks';
import { RatingBadge } from '@/components/rating/rating-badge';
import { RatingBoardView } from '@/components/rating/rating-board-view';
import type { Track } from '@/components/rating/track-icon';
import { TabbedLeaderboardView } from '@/components/tabbed-leaderboard-view';
import { useGTMTracker } from '@/hooks/use-gtm-tracker';
import type { LeaderboardPageView, PracticeView } from '@/lib/leaderboard-views';
import { fetchUserLevel } from '@/lib/level/api';
import type { UserLevel } from '@/lib/level/types';
import { nextRatingTitle, type RatingBoard } from '@/lib/rating';
import type { GenericLeaderboardEntry } from '@/lib/types';

/**
 * The leaderboard page's two tracks (task RT-10): the rating, which is the main
 * leaderboard, and the points from problems, which no rated round stands behind. The
 * one in view is kept in the address, where the rating needs no name.
 */
export function LeaderboardsView({
    initialView,
    initialBoard,
    initialPoints,
}: {
    initialView: LeaderboardPageView;
    /** The rating board as the page loaded it; null when the page did not. */
    initialBoard: RatingBoard | null;
    /** The all-time points as the page loaded them; null when the page did not. */
    initialPoints: GenericLeaderboardEntry[] | null;
}) {
    const t = useTranslations('rating');
    const { trackLeaderboard } = useGTMTracker();
    const [track, setTrack] = useState<Track>(
        initialView === 'rating' ? 'competition' : 'practice',
    );
    const [practiceView, setPracticeView] = useState<PracticeView>(
        initialView === 'rating' ? 'points' : initialView,
    );
    // A track is put on the page when it is first opened, and stays there.
    const [opened, setOpened] = useState<ReadonlySet<Track>>(() => new Set([track]));
    const standing = useOwnStanding(initialBoard);

    const keepInAddress = (view: LeaderboardPageView) => {
        const url = new URL(window.location.href);
        if (view === 'rating') url.searchParams.delete('view');
        else url.searchParams.set('view', view);
        window.history.replaceState(window.history.state, '', url);
    };

    const ratedCount = initialBoard?.entries.length;
    const tracked = useRef(false);
    useEffect(() => {
        if (tracked.current || track !== 'competition') return;
        tracked.current = true;
        trackLeaderboard('view', 'rating', { entryCount: ratedCount, isCompetition: false });
    }, [track, ratedCount, trackLeaderboard]);

    const changeTrack = (next: Track) => {
        if (next === track) return;
        setTrack(next);
        setOpened((current) => new Set([...current, next]));
        keepInAddress(next === 'competition' ? 'rating' : practiceView);
        // `selectedTab` is the name Analytics has a dimension for ("Selected tab").
        trackLeaderboard('tab_change', next === 'competition' ? 'rating' : 'users', {
            selectedTab: next,
            previousTab: track,
            isCompetition: false,
        });
    };

    const changePracticeView = (view: PracticeView) => {
        setPracticeView(view);
        keepInAddress(view);
    };

    return (
        <div className="space-y-8">
            <LeaderboardTracks track={track} onChange={changeTrack} standing={standing} />
            <div
                role="tabpanel"
                id="tabpanel-competition"
                aria-labelledby="track-competition-name"
                hidden={track !== 'competition'}
            >
                {opened.has('competition') ? (
                    <RatingBoardView initialBoard={initialBoard ?? undefined} />
                ) : null}
            </div>
            <div
                role="tabpanel"
                id="tabpanel-practice"
                aria-labelledby="track-practice-name"
                hidden={track !== 'practice'}
                className="space-y-5"
            >
                {opened.has('practice') ? (
                    <>
                        <BoardHeading
                            title={t('tracks.practiceHeading')}
                            description={t('tracks.practiceDescription')}
                        />
                        <TabbedLeaderboardView
                            initialUserLeaderboard={initialPoints}
                            initialView={practiceView}
                            onViewChange={changePracticeView}
                        />
                    </>
                ) : null}
            </div>
        </div>
    );
}

/** Where a signed-in reader stands in each track, with the next step up. */
function useOwnStanding(board: RatingBoard | null) {
    const t = useTranslations('rating');
    const tLevel = useTranslations('level');
    const format = useFormatter();
    const { data: session } = useSession();
    const userId = session?.id;
    const [level, setLevel] = useState<UserLevel | null>(null);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        fetchUserLevel(userId)
            .then((loaded) => {
                if (!cancelled) setLevel(loaded);
            })
            .catch((error: unknown) => {
                // The boards matter more: without a level, the card says nothing about it.
                console.error('[Leaderboards] Failed to load the level:', error);
            });
        return () => {
            cancelled = true;
        };
    }, [userId]);

    if (!userId) return {};
    const own = board?.entries.find((entry) => entry.userId === userId);
    const next = own ? nextRatingTitle(own.rating) : null;
    return {
        competition: own ? (
            <>
                {/* A phone's card has no room for the title's name. */}
                <RatingBadge rating={own.rating} title={own.title} className="sm:hidden" />
                <RatingBadge
                    rating={own.rating}
                    title={own.title}
                    showTitle
                    className="hidden sm:inline-flex"
                />
                <span>
                    {next
                        ? t('nextTitle', {
                              points: next.min - own.rating,
                              title: t(`titles.${next.title}`),
                          })
                        : t('topTitle')}
                </span>
            </>
        ) : null,
        practice: level ? (
            <>
                <span className="inline-flex items-center border border-[var(--platform-line-strong)] px-2 py-1 text-xs font-bold leading-none tabular-nums text-[var(--platform-ink)]">
                    {tLevel('level')} {level.level}
                </span>
                <span>
                    {level.progress.isMaxLevel
                        ? tLevel('maxLevel')
                        : t('tracks.nextLevel', {
                              xp: format.number(
                                  level.progress.xpNeededForNextLevel -
                                      level.progress.currentXpInLevel,
                              ),
                              level: level.level + 1,
                          })}
                </span>
            </>
        ) : null,
    };
}
