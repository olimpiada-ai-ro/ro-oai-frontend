'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Gauge } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useLocale, useTranslations } from 'next-intl';

import { CountryFlag } from '@/components/country-flag';
import { BoardHeading } from '@/components/board-heading';
import { PlatformEmptyState } from '@/components/platform-page-shell';
import { RankMark } from '@/components/rank-mark';
import { NextRatedRound } from '@/components/rating/next-rated-round';
import { RatingBadge } from '@/components/rating/rating-badge';
import { RatingDelta } from '@/components/rating/rating-delta';
import { RatingDistribution } from '@/components/rating/rating-distribution';
import { UserAvatar } from '@/components/user-avatar';
import { UserIdentityPresentation } from '@/components/user-identity-presentation';
import { Link } from '@/i18n/routing';
import { getProfileUrl } from '@/lib/profile-utils';
import { fetchRatingBoard, type RatingBoard, type RatingBoardEntry } from '@/lib/rating';
import { cn } from '@/lib/utils';

const BATCH_SIZE = 100;

/**
 * The rating board (task RT-05), the platform's main leaderboard: the rated participants
 * who appear on leaderboards, best first, with the next rated round and how the ratings
 * are spread. Left without a board, it loads one when it is first shown.
 */
export function RatingBoardView({ initialBoard }: { initialBoard?: RatingBoard }) {
    const t = useTranslations('rating');
    const tRankings = useTranslations('rankings');
    const tCommon = useTranslations('common');
    const tProblems = useTranslations('problems');
    const locale = useLocale();
    const { data: session } = useSession();
    const currentUserId = session?.id ?? session?.user?.email;
    const [board, setBoard] = useState<RatingBoard | null>(initialBoard ?? null);
    const [failed, setFailed] = useState(false);
    const [visible, setVisible] = useState(BATCH_SIZE);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            setBoard(await fetchRatingBoard(locale));
        } catch (error) {
            console.error('[RatingBoard] Failed to load the rating board:', error);
            setFailed(true);
        }
    }, [locale]);

    useEffect(() => {
        if (!initialBoard) void load();
    }, [initialBoard, load]);

    const own = useMemo(
        () => board?.entries.find((entry) => entry.userId === currentUserId),
        [board, currentUserId],
    );

    if (failed) {
        return (
            <PlatformEmptyState
                icon={AlertCircle}
                title={tRankings('error')}
                description={tRankings('loadError')}
                action={
                    <button
                        type="button"
                        onClick={() => void load()}
                        className="inline-flex min-h-11 items-center justify-center bg-[var(--platform-ink)] px-5 text-sm font-semibold text-[var(--platform-paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--platform-focus)]"
                    >
                        {tCommon('retry')}
                    </button>
                }
            />
        );
    }
    if (!board) {
        return (
            <div
                className="h-96 animate-pulse bg-[var(--platform-paper-strong)]"
                role="status"
                aria-label={tCommon('loading')}
            />
        );
    }
    if (board.entries.length === 0) {
        return (
            <PlatformEmptyState
                icon={Gauge}
                title={t('board.empty')}
                description={t('board.emptyHint')}
            />
        );
    }

    const shown = board.entries.slice(0, visible);
    // The reader's own row stays in view while it is further down than the rows shown.
    const pinned = own && !shown.includes(own) ? own : null;

    return (
        <div className="space-y-5">
            <BoardHeading
                title={t('board.heading')}
                description={t('board.description')}
                count={t('board.ratedCount', { count: board.ratedStudents })}
            />

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(21rem,26rem)] xl:items-start xl:gap-8">
                <div className="space-y-6 xl:sticky xl:top-24 xl:order-last">
                    {board.nextRound ? (
                        <NextRatedRound
                            round={board.nextRound}
                            className="platform-panel bg-[var(--platform-paper)] p-4 sm:p-5"
                        />
                    ) : null}
                    <RatingDistribution board={board} own={own?.rating} />
                </div>

                <div className="min-w-0 space-y-6">
                    {board.entries.length >= 3 ? (
                        <RatingPodium
                            entries={board.entries.slice(0, 3)}
                            currentUserId={currentUserId}
                        />
                    ) : null}
                    <div className="platform-panel overflow-x-auto bg-[var(--platform-paper)]">
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="border-b border-[var(--platform-line-strong)] text-xs text-[var(--platform-ink-muted-strong)]">
                                    <th
                                        scope="col"
                                        className="h-12 px-3 text-start font-semibold sm:px-4"
                                    >
                                        {t('board.colPlace')}
                                    </th>
                                    <th
                                        scope="col"
                                        className="h-12 px-3 text-start font-semibold sm:px-4"
                                    >
                                        {t('board.colUser')}
                                    </th>
                                    <th
                                        scope="col"
                                        className="h-12 px-3 text-end font-semibold sm:px-4"
                                    >
                                        {t('board.colRating')}
                                    </th>
                                    <th
                                        scope="col"
                                        className={cn(columnClass, 'hidden sm:table-cell')}
                                    >
                                        {t('board.colRounds')}
                                    </th>
                                    <th
                                        scope="col"
                                        className={cn(columnClass, 'hidden sm:table-cell')}
                                    >
                                        {t('board.colLast')}
                                    </th>
                                    <th
                                        scope="col"
                                        className={cn(columnClass, 'hidden md:table-cell')}
                                    >
                                        {t('board.colPeak')}
                                    </th>
                                    <th
                                        scope="col"
                                        className={cn(
                                            columnClass,
                                            'hidden lg:table-cell xl:hidden 2xl:table-cell',
                                        )}
                                    >
                                        {t('board.colLevel')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {(pinned ? [...shown, pinned] : shown).map((entry) => (
                                    <BoardRow
                                        key={entry.userId}
                                        entry={entry}
                                        current={entry.userId === currentUserId}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {visible < board.entries.length ? (
                        <div className="flex justify-center">
                            <button
                                type="button"
                                onClick={() => setVisible((count) => count + BATCH_SIZE)}
                                className="inline-flex min-h-11 items-center justify-center border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-5 text-sm font-semibold text-[var(--platform-ink)] hover:bg-[var(--platform-paper-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--platform-focus)]"
                            >
                                {tProblems('loadMore')}
                            </button>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

/** The header of a column that only wider screens have room for. */
const columnClass = 'h-12 px-3 text-end font-semibold sm:px-4';

/** The first three, side by side; a phone has them at the top of the table instead. */
function RatingPodium({
    entries,
    currentUserId,
}: {
    entries: RatingBoardEntry[];
    currentUserId?: string | null;
}) {
    const t = useTranslations('rating');
    const tLeaderboard = useTranslations('leaderboard');
    return (
        <ol
            aria-label={tLeaderboard('topPodium')}
            className="platform-panel hidden overflow-hidden bg-[var(--platform-paper)] sm:grid sm:grid-cols-3"
        >
            {entries.map((entry) => (
                <li
                    key={entry.userId}
                    className={cn(
                        'flex min-w-0 flex-col gap-4 border-e border-[var(--platform-line)] p-4 last:border-e-0 lg:p-5',
                        entry.place === 1 &&
                            'bg-[color-mix(in_oklch,var(--platform-citron)_18%,transparent)]',
                        entry.userId === currentUserId &&
                            'bg-[color-mix(in_oklch,var(--platform-violet)_10%,var(--platform-paper))]',
                    )}
                >
                    <div className="flex items-start justify-between gap-2">
                        <RankMark rank={entry.place} />
                        <RatingBadge
                            rating={entry.rating}
                            title={entry.title}
                            showRating={false}
                            showTitle
                        />
                    </div>
                    <BoardUser entry={entry} current={entry.userId === currentUserId} large />
                    <div className="mt-auto">
                        <p className="text-4xl font-bold leading-none tracking-[-0.04em] tabular-nums text-[var(--platform-ink)] [font-family:var(--font-home-display),var(--font-home-sans),system-ui,sans-serif]">
                            {entry.rating}
                        </p>
                        <p className="mt-2 text-xs tabular-nums text-[var(--platform-ink-muted)]">
                            {t('peak')} {entry.peak} · {t('board.colRounds')} {entry.contests}
                        </p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

function BoardUser({
    entry,
    current,
    large = false,
}: {
    entry: RatingBoardEntry;
    current: boolean;
    large?: boolean;
}) {
    const t = useTranslations('rating');
    return (
        <div className={cn('flex min-w-0 items-center', large ? 'gap-3' : 'gap-2.5')}>
            <UserAvatar
                avatar={entry.avatar}
                fallbackInitials={entry.avatarInitials ?? undefined}
                userId={entry.userId}
                username={entry.username}
                loading={large ? 'eager' : undefined}
                className={cn(
                    'shrink-0 border border-[var(--platform-line)]',
                    large ? 'h-12 w-12' : 'h-8 w-8',
                )}
                fallbackClassName={cn('font-semibold', large ? 'text-sm' : 'text-[10px]')}
            />
            <div className="min-w-0">
                <div className="flex min-w-0 items-start gap-1.5">
                    <UserIdentityPresentation
                        surface="GLOBAL_LEADERBOARD"
                        layout="stacked"
                        compact
                        identityPresentation={entry.identityPresentation}
                        username={
                            <Link
                                href={getProfileUrl(entry.userId, entry.username)}
                                className="block max-w-full truncate font-semibold leading-[2.75rem] text-inherit underline-offset-4 hover:underline"
                            >
                                {entry.username}
                            </Link>
                        }
                    />
                    {entry.country ? (
                        <CountryFlag
                            countryCode={entry.country.code}
                            countryName={entry.country.name}
                            size="sm"
                            showName={false}
                            className="shrink-0"
                        />
                    ) : null}
                </div>
                {current ? (
                    <span className="block text-xs text-[var(--platform-violet)]">
                        {t('board.you')}
                    </span>
                ) : null}
            </div>
        </div>
    );
}

function BoardRow({ entry, current }: { entry: RatingBoardEntry; current: boolean }) {
    const t = useTranslations('rating');
    return (
        <tr
            className={cn(
                'border-b border-[var(--platform-line)] last:border-b-0',
                current &&
                    'bg-[color-mix(in_oklch,var(--platform-violet)_10%,var(--platform-paper))]',
            )}
            aria-current={current ? 'true' : undefined}
        >
            <td className="px-3 py-2.5 align-middle sm:px-4">
                <RankMark rank={entry.place} />
            </td>
            <td className="w-full max-w-0 px-2 py-2 align-middle sm:w-auto sm:max-w-none sm:px-4">
                <BoardUser entry={entry} current={current} />
            </td>
            <td className="px-3 py-2.5 text-end align-middle sm:px-4">
                <RatingBadge rating={entry.rating} title={entry.title} className="sm:hidden" />
                <RatingBadge
                    rating={entry.rating}
                    title={entry.title}
                    showTitle
                    className="hidden sm:inline-flex"
                />
            </td>
            <td className="hidden px-3 py-2.5 text-end align-middle tabular-nums text-[var(--platform-ink)] sm:table-cell sm:px-4">
                {entry.contests}
            </td>
            <td className="hidden px-3 py-2.5 text-end align-middle sm:table-cell sm:px-4">
                {entry.contests > 1 ? (
                    <RatingDelta delta={entry.lastDelta} />
                ) : (
                    <span className="text-xs text-[var(--platform-ink-muted)]">
                        {t('firstRating')}
                    </span>
                )}
            </td>
            <td className="hidden px-3 py-2.5 text-end align-middle tabular-nums text-[var(--platform-ink-muted-strong)] md:table-cell sm:px-4">
                {entry.peak}
            </td>
            <td className="hidden px-3 py-2.5 text-end align-middle tabular-nums text-[var(--platform-ink-muted-strong)] sm:px-4 lg:table-cell xl:hidden 2xl:table-cell">
                {entry.level ?? '—'}
            </td>
        </tr>
    );
}
