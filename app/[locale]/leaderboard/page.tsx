import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ArrowRight, Building2, Globe2, MapPinned, Medal, Trophy } from 'lucide-react';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { StructuredData } from '@/components/structured-data';
import { LeaderboardsView } from '@/components/leaderboards-view';
import { Link } from '@/i18n/routing';
import { getServerLocale } from '@/lib/i18n-server';
import { requestedLeaderboardView, type LeaderboardPageView } from '@/lib/leaderboard-views';
import { fetchPointsLeaderboard } from '@/lib/points-leaderboard';
import { fetchRatingBoard, type RatingBoard } from '@/lib/rating';
import { generateLeaderboardMetadata } from '@/lib/seo/page-metadata';
import { generateItemListSchema } from '@/lib/seo/structured-data';
import type { GenericLeaderboardEntry } from '@/lib/types';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

/**
 * Generate metadata for leaderboard page.
 */
export async function generateMetadata(): Promise<Metadata> {
    const locale = await getServerLocale();
    const metadata = await generateLeaderboardMetadata(locale);

    return {
        title: metadata.title,
        description: metadata.description,
        keywords: metadata.keywords,
        openGraph: metadata.openGraph,
        twitter: metadata.twitter,
        alternates: metadata.alternates,
        robots: metadata.robots,
    };
}

/** The points by participant; null when they cannot be read, which the view then retries. */
async function loadPoints(locale: Locale): Promise<GenericLeaderboardEntry[] | null> {
    try {
        return await fetchPointsLeaderboard(locale, { next: { revalidate: 30 } });
    } catch (error) {
        console.error('[LeaderboardPage] Failed to load the points:', error);
        return null;
    }
}

/** The rating board; null when it cannot be read or nobody has a rating yet. */
async function loadRatingBoard(locale: Locale): Promise<RatingBoard | null> {
    try {
        const board = await fetchRatingBoard(locale, { next: { revalidate: 30 } });
        return board.entries.length > 0 ? board : null;
    } catch (error) {
        console.error('[LeaderboardPage] Failed to load the rating board:', error);
        return null;
    }
}

/**
 * The leaderboards (task RT-10): by rating unless the address asks for the points, which
 * also stand in for a rating board that cannot be read.
 */
async function LeaderboardPage({
    searchParams,
}: {
    searchParams: Promise<{ view?: string | string[] }>;
}) {
    const [locale, { view: requestedView }] = await Promise.all([getServerLocale(), searchParams]);
    const requested = requestedLeaderboardView(requestedView) ?? 'rating';
    const board = requested === 'rating' ? await loadRatingBoard(locale) : null;
    const view: LeaderboardPageView =
        requested === 'rating' ? (board ? 'rating' : 'points') : requested;
    const [points, t, tTracks, tAll] = await Promise.all([
        view === 'points' ? loadPoints(locale) : null,
        getTranslations('leaderboard'),
        getTranslations('rating.tracks'),
        getTranslations(),
    ]);
    const community = [
        { href: '/rankings/institutions', label: tAll('rankings.institutionTitle'), icon: Trophy },
        { href: '/rankings/counties', label: tAll('rankings.countyTitle'), icon: MapPinned },
        { href: '/institutions', label: tAll('navigation.institutions'), icon: Building2 },
        { href: '/countries', label: tAll('countries.title'), icon: Globe2 },
        { href: '/achievements', label: tAll('navigation.achievements'), icon: Medal },
    ];
    const itemListSchema = board
        ? generateItemListSchema(
              board.entries.slice(0, 10).map((entry) => ({
                  rank: entry.place,
                  userId: entry.userId,
                  username: entry.username,
                  avatar: entry.avatar ?? undefined,
                  totalScore: entry.rating,
              })),
              locale,
              board.entries.length,
              'rating',
          )
        : points && points.length > 0
          ? generateItemListSchema(points.slice(0, 10), locale, points.length)
          : null;

    return (
        <PlatformPageShell contentClassName="space-y-8">
            {itemListSchema ? <StructuredData data={itemListSchema} /> : null}

            <PlatformPageHeader
                eyebrow={t('fullLeaderboard')}
                icon={Trophy}
                title={t('title')}
                description={t('subtitle')}
                aside={
                    <Link
                        href="/rating"
                        className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-4 py-2 text-sm font-semibold text-[var(--platform-ink)] hover:bg-[var(--platform-paper-strong)]"
                    >
                        {tTracks('difference')}
                        <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                }
            />

            <nav aria-label={t('fullLeaderboard')} className="flex flex-wrap gap-x-6 gap-y-1">
                {community.map(({ href, label, icon: Icon }) => (
                    <Link
                        key={href}
                        href={href}
                        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--platform-focus)]"
                    >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {label}
                    </Link>
                ))}
            </nav>

            <LeaderboardsView initialView={view} initialBoard={board} initialPoints={points} />
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'leaderboard', 'problems', 'rankings', 'rating', 'stats'],
    LeaderboardPage,
);
