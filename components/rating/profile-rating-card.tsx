'use client';

import { useEffect, useMemo, useState } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Gauge } from 'lucide-react';
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
    type TooltipContentProps,
} from 'recharts';

import { RatingBadge } from '@/components/rating/rating-badge';
import { Link } from '@/i18n/routing';
import {
    fetchRatingProfile,
    nextRatingTier,
    RATING_TIERS,
    type RatingChange,
    type RatingProfile,
} from '@/lib/rating';

type Point = { index: number; rating: number; change: RatingChange | null };

/** Dots on every round up to this many; past it only the last round has one. */
const MAX_DOTTED_POINTS = 12;

/**
 * A student's rating on their profile (task T-11): the rating and its tier, the peak, the
 * rated rounds, a chart of the rating after each round and the rounds as a list, which
 * carries every value of the chart.
 */
export function ProfileRatingCard({
    profileIdentifier,
    isOwnProfile,
}: {
    profileIdentifier: string;
    isOwnProfile: boolean;
}) {
    const t = useTranslations('rating');
    const [profile, setProfile] = useState<RatingProfile | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void fetchRatingProfile(profileIdentifier).then((loaded) => {
            if (cancelled) return;
            if (loaded) setProfile(loaded);
            else setFailed(true);
        });
        return () => {
            cancelled = true;
        };
    }, [profileIdentifier]);

    return (
        <section
            aria-labelledby="profile-rating-heading"
            className="platform-panel bg-[var(--platform-paper)]"
        >
            <header className="flex items-start gap-3 border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
                <Gauge
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 text-[var(--platform-violet)]"
                />
                <div className="min-w-0">
                    <h2
                        id="profile-rating-heading"
                        className="text-lg font-semibold text-[var(--platform-ink)]"
                    >
                        {t('title')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('description')}
                    </p>
                </div>
            </header>
            {failed ? (
                <p className="px-4 py-5 text-sm text-[var(--platform-ink-muted)] sm:px-6">
                    {t('loadError')}
                </p>
            ) : !profile ? (
                <div
                    className="h-40 animate-pulse bg-[var(--platform-paper-strong)]"
                    aria-hidden="true"
                />
            ) : profile.rating === null ? (
                <div className="px-4 py-5 sm:px-6">
                    <p className="font-semibold text-[var(--platform-ink)]">{t('unrated')}</p>
                    <p className="mt-1 text-sm text-[var(--platform-ink-muted)]">
                        {isOwnProfile ? t('unratedHint') : t('unratedHintOther')}
                    </p>
                </div>
            ) : (
                <RatedBody profile={profile as RatingProfile & { rating: number }} />
            )}
        </section>
    );
}

function RatedBody({ profile }: { profile: RatingProfile & { rating: number } }) {
    const t = useTranslations('rating');
    const format = useFormatter();
    const locale = useLocale();
    const next = nextRatingTier(profile.rating);
    const points = useMemo<Point[]>(() => {
        if (profile.history.length === 0) return [];
        return [
            { index: 0, rating: profile.history[0].ratingBefore, change: null },
            ...profile.history.map((change, i) => ({
                index: i + 1,
                rating: change.ratingAfter,
                change,
            })),
        ];
    }, [profile.history]);
    const { domain, ticks } = useMemo(() => yScale(points.map((point) => point.rating)), [points]);
    const name = (change: RatingChange) =>
        locale === 'en' && change.competitionNameEn
            ? change.competitionNameEn
            : change.competitionName;
    const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' });
    const delta = (value: number) =>
        value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0';

    return (
        <div className="space-y-5 px-4 py-5 sm:px-6">
            <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
                <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                        {t('current')}
                    </dt>
                    <dd className="mt-1 flex items-center gap-3">
                        <span className="text-4xl font-semibold tabular-nums tracking-[-0.04em] text-[var(--platform-ink)]">
                            {profile.rating}
                        </span>
                        <RatingBadge
                            rating={profile.rating}
                            tier={profile.tier}
                            showRating={false}
                            className="text-sm"
                        />
                    </dd>
                </div>
                {profile.peak !== null ? (
                    <div>
                        <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                            {t('peak')}
                        </dt>
                        <dd className="mt-1 text-xl font-semibold tabular-nums text-[var(--platform-ink)]">
                            {profile.peak}
                        </dd>
                    </div>
                ) : null}
                <div>
                    <dt className="sr-only">{t('history')}</dt>
                    <dd className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t('contests', { count: profile.contests })}
                    </dd>
                </div>
            </dl>
            <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                {next
                    ? t('nextTier', {
                          points: next.min - profile.rating,
                          tier: t(`tiers.${next.tier}`),
                      })
                    : t('topTier')}
            </p>

            {points.length > 1 ? (
                <figure className="space-y-2">
                    <figcaption className="text-xs font-semibold text-[var(--platform-ink-muted)]">
                        {t('chartLabel')}
                    </figcaption>
                    <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                                data={points}
                                margin={{ top: 8, right: 12, bottom: 4, left: 0 }}
                                accessibilityLayer
                                title={t('chartLabel')}
                            >
                                <CartesianGrid
                                    vertical={false}
                                    stroke="var(--platform-line)"
                                    strokeWidth={1}
                                />
                                <XAxis dataKey="index" hide />
                                {RATING_TIERS.filter(
                                    ({ min }) => min > domain[0] && min <= domain[1],
                                ).map(({ tier, min }) => (
                                    <ReferenceLine
                                        key={tier}
                                        y={min}
                                        stroke="var(--platform-line-strong)"
                                        strokeWidth={1}
                                        label={{
                                            value: t(`tiers.${tier}`),
                                            position: 'insideTopRight',
                                            fill: 'var(--platform-ink-muted)',
                                            fontSize: 11,
                                            // Under the rating line (layer 400), as before
                                            // recharts 3 put labels on top of everything.
                                            zIndex: 350,
                                        }}
                                    />
                                ))}
                                <YAxis
                                    domain={domain}
                                    ticks={ticks}
                                    width={44}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fill: 'var(--platform-ink-muted)', fontSize: 12 }}
                                />
                                <Tooltip
                                    cursor={{
                                        stroke: 'var(--platform-line-strong)',
                                        strokeWidth: 1,
                                    }}
                                    content={(props: TooltipContentProps) => (
                                        <RatingTooltip
                                            {...props}
                                            name={name}
                                            date={date}
                                            delta={delta}
                                        />
                                    )}
                                    isAnimationActive={false}
                                />
                                <Line
                                    type="linear"
                                    dataKey="rating"
                                    stroke="var(--platform-violet)"
                                    strokeWidth={2}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    isAnimationActive={false}
                                    dot={(props: { cx?: number; cy?: number; index?: number }) => {
                                        const { cx, cy, index = 0 } = props;
                                        const shown =
                                            points.length <= MAX_DOTTED_POINTS ||
                                            index === points.length - 1;
                                        return cx == null || cy == null || !shown ? (
                                            <g key={`dot-${index}`} />
                                        ) : (
                                            <circle
                                                key={`dot-${index}`}
                                                cx={cx}
                                                cy={cy}
                                                r={4}
                                                fill="var(--platform-violet)"
                                                stroke="var(--platform-paper)"
                                                strokeWidth={2}
                                            />
                                        );
                                    }}
                                    activeDot={{
                                        r: 5,
                                        fill: 'var(--platform-violet)',
                                        stroke: 'var(--platform-paper)',
                                        strokeWidth: 2,
                                    }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </figure>
            ) : null}

            <div>
                <h3 className="text-sm font-semibold text-[var(--platform-ink)]">{t('history')}</h3>
                <ol className="mt-2 max-h-72 divide-y divide-[var(--platform-line)] overflow-y-auto border-y border-[var(--platform-line)]">
                    {[...profile.history].reverse().map((change) => (
                        <li
                            key={change.competitionId}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm"
                        >
                            <span className="min-w-0">
                                <Link
                                    href={`/competitions/${change.competitionId}`}
                                    className="block truncate font-semibold text-[var(--platform-ink)] underline-offset-4 hover:underline"
                                >
                                    {name(change)}
                                </Link>
                                <span className="text-xs text-[var(--platform-ink-muted)]">
                                    {date(change.date)} ·{' '}
                                    {t('place', { rank: change.rank, fieldSize: change.fieldSize })}
                                </span>
                            </span>
                            <span className="text-end tabular-nums">
                                <span className="block font-semibold text-[var(--platform-ink)]">
                                    {change.ratingAfter}
                                </span>
                                <span className="block text-xs text-[var(--platform-ink-muted-strong)]">
                                    {delta(change.delta)}
                                </span>
                            </span>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}

function RatingTooltip({
    active,
    payload,
    name,
    date,
    delta,
}: TooltipContentProps & {
    name: (change: RatingChange) => string;
    date: (value: string) => string;
    delta: (value: number) => string;
}) {
    const t = useTranslations('rating');
    const point = payload?.[0]?.payload as Point | undefined;
    if (!active || !point) return null;
    return (
        <div className="max-w-64 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-2 text-xs shadow-[3px_3px_0_var(--platform-line)]">
            <p className="text-base font-bold tabular-nums text-[var(--platform-ink)]">
                {point.rating}
                {point.change ? (
                    <span className="ms-2 text-xs font-semibold text-[var(--platform-ink-muted-strong)]">
                        {delta(point.change.delta)}
                    </span>
                ) : null}
            </p>
            {point.change ? (
                <>
                    <p className="mt-1 font-semibold text-[var(--platform-ink)]">
                        {name(point.change)}
                    </p>
                    <p className="text-[var(--platform-ink-muted)]">
                        {date(point.change.date)} ·{' '}
                        {t('place', { rank: point.change.rank, fieldSize: point.change.fieldSize })}
                    </p>
                </>
            ) : (
                <p className="mt-1 text-[var(--platform-ink-muted)]">{t('start')}</p>
            )}
        </div>
    );
}

/**
 * A y range padded around the ratings, on round steps, with at most six ticks. The tier
 * thresholds inside it get lines of their own, labelled with the tier they start.
 */
export function yScale(ratings: number[]): { domain: [number, number]; ticks: number[] } {
    const values = ratings.length === 0 ? [800] : ratings;
    const span = Math.max(...values) - Math.min(...values) + 80;
    const step = span <= 250 ? 50 : span <= 500 ? 100 : 200;
    const low = Math.floor((Math.min(...values) - 40) / step) * step;
    const high = Math.ceil((Math.max(...values) + 40) / step) * step;
    const ticks: number[] = [];
    for (let tick = low; tick <= high; tick += step) ticks.push(tick);
    return { domain: [low, high], ticks };
}
