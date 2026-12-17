'use client';

import { useDirection } from '@radix-ui/react-direction';
import type { ReactNode } from 'react';
import { ArrowRight, Award } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { NextRatedRound } from '@/components/rating/next-rated-round';
import { RatingBadge } from '@/components/rating/rating-badge';
import { RatingDelta } from '@/components/rating/rating-delta';
import { RatingMarks } from '@/components/rating/rating-marks';
import { TrackIcon, type Track } from '@/components/rating/track-icon';
import { Link } from '@/i18n/routing';
import { TIER_CONFIG } from '@/lib/level/tier-config';
import type { UserLevel } from '@/lib/level/types';
import {
    ratingTitleColor,
    ratingTitleOf,
    ratingTitleProgress,
    type RatingChange,
    type RatingProfile,
} from '@/lib/rating';
import { textDirection } from '@/lib/text-direction';
import type { UserProfile } from '@/lib/types';
import { cn } from '@/lib/utils';

const displayFont =
    '[font-family:var(--font-home-display),var(--font-home-sans),system-ui,sans-serif]';

/**
 * What a person has achieved, in two equal cards (task RT-10): competing, as the rating
 * and its title, and practising, as the level, the XP and the points from problems. Each
 * shows the next step up.
 */
export function ProfileTracks({
    profile,
    rating,
    userLevel,
    isOwnProfile,
}: {
    profile: UserProfile;
    /** The rating, or null when it could not be loaded. */
    rating: RatingProfile | null;
    userLevel?: UserLevel;
    isOwnProfile: boolean;
}) {
    const t = useTranslations('rating.tracks');
    // Nothing to say about practice: a level that did not load and no points yet.
    const practice = userLevel || profile.leaderboardPlaced;
    return (
        <div className="space-y-3">
            <div className={cn('grid gap-6', practice && 'lg:grid-cols-2')}>
                <TrackCard track="competition">
                    <CompetitionBody rating={rating} isOwnProfile={isOwnProfile} />
                </TrackCard>
                {practice ? (
                    <TrackCard track="practice">
                        <PracticeBody profile={profile} userLevel={userLevel} />
                    </TrackCard>
                ) : null}
            </div>
            <Link
                href="/rating"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline"
            >
                {t('difference')}
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
        </div>
    );
}

function TrackCard({ track, children }: { track: Track; children: ReactNode }) {
    const t = useTranslations('rating.tracks');
    return (
        <section
            aria-labelledby={`profile-${track}-heading`}
            className="platform-panel flex min-w-0 flex-col bg-[var(--platform-paper)]"
        >
            <header className="flex items-start gap-3 border-b border-[var(--platform-line)] p-4 sm:px-6">
                <TrackIcon track={track} />
                <div className="min-w-0">
                    <h2
                        id={`profile-${track}-heading`}
                        className="text-lg font-semibold leading-tight tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        {t(track)}
                    </h2>
                    <p className="mt-1 text-pretty text-sm leading-5 text-[var(--platform-ink-muted)]">
                        {t(`${track}Hint`)}
                    </p>
                </div>
            </header>
            <div className="flex flex-1 flex-col gap-5 p-4 sm:px-6 sm:py-5">{children}</div>
        </section>
    );
}

function CompetitionBody({
    rating: profile,
    isOwnProfile,
}: {
    rating: RatingProfile | null;
    isOwnProfile: boolean;
}) {
    const t = useTranslations('rating');
    const locale = useLocale();
    const invitation =
        isOwnProfile && profile?.nextRound ? (
            <NextRatedRound
                round={profile.nextRound}
                className="mt-auto border-t border-[var(--platform-line)] pt-4"
            />
        ) : null;

    if (!profile) {
        return <p className="text-sm text-[var(--platform-ink-muted)]">{t('loadError')}</p>;
    }
    if (profile.rating === null) {
        return (
            <>
                <div>
                    <p className="font-semibold text-[var(--platform-ink)]">{t('unrated')}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {isOwnProfile
                            ? t('unratedHint', { start: profile.start })
                            : t('unratedHintOther')}
                    </p>
                </div>
                {invitation}
            </>
        );
    }

    const title = profile.title ?? ratingTitleOf(profile.rating);
    const peak = profile.peak ?? profile.rating;
    const last = profile.history.at(-1);
    const best = profile.history.reduce<RatingChange | null>(
        (top, change) => (!top || change.performance > top.performance ? change : top),
        null,
    );
    const topPercent =
        profile.place !== null && profile.ratedStudents > 0
            ? Math.max(1, Math.ceil((profile.place / profile.ratedStudents) * 100))
            : null;

    return (
        <>
            <TrackNumber
                label={t('current')}
                value={<span data-testid="rating-current">{profile.rating}</span>}
            >
                <RatingBadge
                    rating={profile.rating}
                    title={title}
                    showRating={false}
                    showTitle
                    size="md"
                />
                {last ? (
                    <span className="flex items-center gap-1.5 text-sm">
                        {last.first ? null : <RatingDelta delta={last.delta} />}
                        <span className="text-[var(--platform-ink-muted)]">
                            {last.first ? t('firstRating') : t('sinceLastRound')}
                        </span>
                    </span>
                ) : null}
            </TrackNumber>
            <TitleProgress rating={profile.rating} />
            <Stats>
                <Stat label={t('peak')} value={peak}>
                    {t(`titles.${profile.peakTitle ?? ratingTitleOf(peak)}`)}
                </Stat>
                <Stat label={t('place')} value={profile.place !== null ? `#${profile.place}` : '—'}>
                    {topPercent !== null
                        ? `${t('placeAmong', { count: profile.ratedStudents })} · ${t('placeTop', { percent: topPercent })}`
                        : t('placeHidden')}
                </Stat>
                <Stat label={t('rounds')} value={profile.contests}>
                    {t('roundsRated')}
                </Stat>
                <Stat label={t('bestRound')} value={best?.performance ?? '—'}>
                    {best
                        ? locale === 'en' && best.competitionNameEn
                            ? best.competitionNameEn
                            : best.competitionName
                        : null}
                </Stat>
            </Stats>
            {invitation}
        </>
    );
}

function PracticeBody({ profile, userLevel }: { profile: UserProfile; userLevel?: UserLevel }) {
    const t = useTranslations('rating.tracks');
    const tLevel = useTranslations('level');
    const tProfile = useTranslations('profile');
    const locale = useLocale();
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    const tier = userLevel ? TIER_CONFIG[userLevel.tier] : null;

    return (
        <>
            {userLevel && tier ? (
                <>
                    <TrackNumber label={tLevel('level')} value={userLevel.level}>
                        <span
                            className="inline-flex items-center gap-2 border bg-[var(--platform-paper-strong)] px-2.5 py-1.5 text-sm font-semibold leading-none text-[var(--platform-ink)]"
                            style={{ borderColor: tier.borderColor }}
                        >
                            <span aria-hidden="true">{tier.icon}</span>
                            {tLevel(`tiers.${userLevel.tier}`)}
                        </span>
                        <span className="text-sm tabular-nums text-[var(--platform-ink-muted)]">
                            {number.format(userLevel.totalXp)} XP
                        </span>
                    </TrackNumber>
                    <LevelProgress userLevel={userLevel} />
                </>
            ) : null}
            {profile.leaderboardPlaced ? (
                <Stats>
                    <Stat label={t('points')} value={number.format(profile.totalScore)} />
                    <Stat
                        label={t('pointsPlace')}
                        value={
                            profile.rank > 0 ? (
                                <Link
                                    href="/leaderboard?view=points"
                                    className="underline-offset-4 hover:underline"
                                >
                                    #{number.format(profile.rank)}
                                </Link>
                            ) : (
                                '—'
                            )
                        }
                    />
                    <Stat
                        label={tProfile('problemsSolved')}
                        value={number.format(profile.problemsSolved)}
                    />
                    <Stat
                        label={tProfile('averageScore')}
                        value={`${number.format(profile.averageScore)}%`}
                    />
                </Stats>
            ) : null}
            <Link
                href="/achievements"
                className="mt-auto inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline"
            >
                <Award className="size-4" aria-hidden="true" />
                {tLevel('viewAchievements')}
            </Link>
        </>
    );
}

/** A track's number, as large in one track as in the other. */
function TrackNumber({
    label,
    value,
    children,
}: {
    label: string;
    value: ReactNode;
    children: ReactNode;
}) {
    return (
        <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                {label}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span
                    className={cn(
                        'text-6xl font-bold leading-none tracking-[-0.05em] tabular-nums text-[var(--platform-ink)]',
                        displayFont,
                    )}
                >
                    {value}
                </span>
                <span className="flex flex-col items-start gap-1.5">{children}</span>
            </div>
        </div>
    );
}

function ProgressBar({
    label,
    min,
    max,
    now,
    fraction,
    color,
}: {
    label: string;
    min: number;
    max: number;
    now: number;
    /** How much of the way is covered, from 0 to 1. */
    fraction: number;
    color: string;
}) {
    return (
        <div
            className="h-2.5 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)]"
            role="progressbar"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={now}
            aria-label={label}
        >
            <div
                className="h-full"
                style={{ width: `${(fraction * 100).toFixed(1)}%`, backgroundColor: color }}
            />
        </div>
    );
}

/** How far the rating is inside its title, and how many points the next one needs. */
function TitleProgress({ rating }: { rating: number }) {
    const t = useTranslations('rating');
    const progress = ratingTitleProgress(rating);
    const next =
        progress.to !== null
            ? { title: ratingTitleOf(progress.to), points: progress.to - rating, at: progress.to }
            : null;
    return (
        <div>
            <p className="text-sm font-semibold text-[var(--platform-ink)]">
                {next
                    ? t('nextTitle', { points: next.points, title: t(`titles.${next.title}`) })
                    : t('topTitle')}
            </p>
            <div className="mt-2">
                <ProgressBar
                    label={t('nextTitleLabel')}
                    min={progress.from}
                    max={progress.to ?? rating}
                    now={Math.max(progress.from, rating)}
                    fraction={progress.fraction}
                    color={ratingTitleColor(progress.title)}
                />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--platform-ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                    <RatingMarks title={progress.title} size={9} />
                    {t(`titles.${progress.title}`)} · {progress.from}
                </span>
                {next ? (
                    <span className="inline-flex items-center gap-1.5">
                        <RatingMarks title={next.title} size={9} />
                        {t(`titles.${next.title}`)} · {next.at}
                    </span>
                ) : null}
            </div>
        </div>
    );
}

/** How far the XP is inside its level, and how much the next one needs. */
function LevelProgress({ userLevel }: { userLevel: UserLevel }) {
    const t = useTranslations('rating.tracks');
    const tLevel = useTranslations('level');
    const locale = useLocale();
    const number = new Intl.NumberFormat(locale);
    const { currentXpInLevel: have, xpNeededForNextLevel: need, isMaxLevel } = userLevel.progress;
    return (
        <div>
            <p className="text-sm font-semibold text-[var(--platform-ink)]">
                {isMaxLevel
                    ? tLevel('maxLevel')
                    : t('nextLevel', {
                          xp: number.format(need - have),
                          level: userLevel.level + 1,
                      })}
            </p>
            <div className="mt-2">
                <ProgressBar
                    label={t('nextLevelLabel')}
                    min={0}
                    max={isMaxLevel ? 100 : need}
                    now={isMaxLevel ? 100 : have}
                    fraction={isMaxLevel || need <= 0 ? 1 : Math.min(1, have / need)}
                    color="var(--platform-citron)"
                />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--platform-ink-muted)]">
                <span>
                    {tLevel('level')} {userLevel.level}
                </span>
                {isMaxLevel ? null : (
                    <>
                        <span>
                            {number.format(have)} / {number.format(need)} XP
                        </span>
                        <span>
                            {tLevel('level')} {userLevel.level + 1}
                        </span>
                    </>
                )}
            </div>
        </div>
    );
}

function Stats({ children }: { children: ReactNode }) {
    return (
        <dl className="grid grid-cols-2 gap-px border border-[var(--platform-line)] bg-[var(--platform-line)] sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
            {children}
        </dl>
    );
}

function Stat({
    label,
    value,
    children,
}: {
    label: string;
    value: ReactNode;
    children?: ReactNode;
}) {
    const page = useDirection();
    return (
        <div className="min-w-0 bg-[var(--platform-paper)] px-3 py-3">
            <dt className="text-xs font-semibold leading-4 text-[var(--platform-ink-muted)]">
                {label}
            </dt>
            <dd className="mt-1">
                <span className="block text-xl font-semibold tabular-nums text-[var(--platform-ink)]">
                    {value}
                </span>
                {children ? (
                    <span
                        dir={
                            typeof children === 'string' ? textDirection(children, page) : undefined
                        }
                        className="block truncate text-xs text-[var(--platform-ink-muted)]"
                    >
                        {children}
                    </span>
                ) : null}
            </dd>
        </div>
    );
}
