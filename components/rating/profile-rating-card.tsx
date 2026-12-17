'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useMemo, useState } from 'react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';

import { RatingBadge } from '@/components/rating/rating-badge';
import { RatingChart, ratingChartPoints } from '@/components/rating/rating-chart';
import { RatingDelta } from '@/components/rating/rating-delta';
import { RatingMarks } from '@/components/rating/rating-marks';
import { Link } from '@/i18n/routing';
import { ratingTitleOf, type RatingChange, type RatingProfile } from '@/lib/rating';
import { textDirection } from '@/lib/text-direction';
import { cn } from '@/lib/utils';

/**
 * How a rating has moved (task RT-04): a chart of it over the titles, and the rounds as a
 * table, which carries every value of the chart. The rating itself stands in the
 * profile's competition card; without a rated round there is nothing to show here.
 */
export function ProfileRatingCard({ profile }: { profile: RatingProfile }) {
    const t = useTranslations('rating');
    const format = useFormatter();
    const locale = useLocale();
    const [showPerformance, setShowPerformance] = useState(true);
    const [showRange, setShowRange] = useState(true);

    const points = useMemo(
        () => ratingChartPoints(profile.history, profile.start),
        [profile.history, profile.start],
    );
    if (profile.history.length === 0) return null;

    const roundName = (change: RatingChange) =>
        locale === 'en' && change.competitionNameEn
            ? change.competitionNameEn
            : change.competitionName;
    const formatDate = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' });
    const formatShortDate = (value: string) =>
        format.dateTime(new Date(value), { day: 'numeric', month: 'short' });

    return (
        <section
            id="profile-rating"
            aria-labelledby="profile-rating-heading"
            className="platform-panel scroll-mt-28 bg-[var(--platform-paper)]"
        >
            <header className="border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
                <h2
                    id="profile-rating-heading"
                    className="text-lg font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                >
                    {t('chartTitle')}
                </h2>
            </header>
            <div className="space-y-6 px-4 py-5 sm:px-6">
                {points.length > 1 ? (
                    <div>
                        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--platform-ink-muted-strong)]">
                            <span className="inline-flex items-center gap-1.5">
                                <svg width="26" height="10" aria-hidden="true">
                                    <line
                                        x1="0"
                                        y1="5"
                                        x2="26"
                                        y2="5"
                                        stroke="var(--platform-violet)"
                                        strokeWidth="2"
                                    />
                                    <circle
                                        cx="13"
                                        cy="5"
                                        r="4"
                                        fill="var(--platform-violet)"
                                        stroke="var(--platform-paper)"
                                        strokeWidth="2"
                                    />
                                </svg>
                                {t('legendRating')}
                            </span>
                            <LegendToggle
                                pressed={showPerformance}
                                onChange={setShowPerformance}
                                label={t('legendPerformance')}
                            >
                                <svg width="12" height="12" aria-hidden="true">
                                    <path
                                        d="M6 1L11 6L6 11L1 6Z"
                                        fill="none"
                                        stroke="var(--platform-ink-muted-strong)"
                                        strokeWidth="1.5"
                                    />
                                </svg>
                            </LegendToggle>
                            <LegendToggle
                                pressed={showRange}
                                onChange={setShowRange}
                                label={t('legendRange')}
                            >
                                <svg width="14" height="10" aria-hidden="true">
                                    <rect
                                        width="14"
                                        height="10"
                                        fill="var(--platform-ink)"
                                        opacity="0.2"
                                    />
                                </svg>
                            </LegendToggle>
                        </div>
                        <RatingChart
                            points={points}
                            showPerformance={showPerformance}
                            showRange={showRange}
                            roundName={roundName}
                            formatDate={formatDate}
                            formatShortDate={formatShortDate}
                        />
                    </div>
                ) : null}

                <div>
                    <h3 className="text-sm font-semibold text-[var(--platform-ink)]">
                        {t('historyTitle')}
                    </h3>
                    <div className="mt-2 max-h-[26rem] overflow-auto border-y border-[var(--platform-line)]">
                        <table className="w-full border-collapse text-sm">
                            <thead className="sticky top-0 z-10 bg-[var(--platform-paper)]">
                                <tr className="border-b border-[var(--platform-line-strong)] text-xs uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                                    <th
                                        scope="col"
                                        className="px-2 py-2.5 text-start font-semibold"
                                    >
                                        {t('colRound')}
                                    </th>
                                    <th
                                        scope="col"
                                        className="hidden px-2 py-2.5 text-end font-semibold sm:table-cell"
                                    >
                                        {t('colPlace')}
                                    </th>
                                    <th
                                        scope="col"
                                        className="hidden px-2 py-2.5 text-end font-semibold sm:table-cell"
                                    >
                                        {t('performance')}
                                    </th>
                                    <th
                                        scope="col"
                                        className="hidden px-2 py-2.5 text-end font-semibold sm:table-cell"
                                    >
                                        {t('colChange')}
                                    </th>
                                    <th scope="col" className="px-2 py-2.5 text-end font-semibold">
                                        {t('colRating')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...profile.history].reverse().map((change) => (
                                    <HistoryRow
                                        key={change.competitionId}
                                        change={change}
                                        name={roundName(change)}
                                        date={formatDate(change.date)}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>
    );
}

function LegendToggle({
    pressed,
    onChange,
    label,
    children,
}: {
    pressed: boolean;
    onChange: (pressed: boolean) => void;
    label: string;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(!pressed)}
            className={cn(
                'inline-flex min-h-9 items-center gap-1.5 border border-[var(--platform-line)] px-2.5 font-medium transition-colors hover:border-[var(--platform-line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--platform-focus)]',
                !pressed && 'text-[var(--platform-ink-muted)] line-through',
            )}
        >
            {children}
            {label}
        </button>
    );
}

function HistoryRow({ change, name, date }: { change: RatingChange; name: string; date: string }) {
    const t = useTranslations('rating');
    const page = useDirection();
    const place = t('placeOf', { rank: change.rank, fieldSize: change.fieldSize });
    const retitled = change.titleBefore !== change.titleAfter;
    return (
        <tr className="border-b border-[var(--platform-line)] last:border-b-0">
            <th scope="row" className="min-w-0 px-2 py-2.5 text-start font-normal">
                <Link
                    href={`/competitions/${change.competitionId}`}
                    className="font-semibold text-[var(--platform-ink)] underline-offset-4 hover:underline"
                >
                    <bdi dir={textDirection(name, page)}>{name}</bdi>
                </Link>
                {change.weight < 1 ? (
                    <span className="ms-2 inline-block border border-[var(--platform-line-strong)] px-1.5 text-[0.68rem] font-semibold text-[var(--platform-ink-muted-strong)]">
                        {t('countsHalf')}
                    </span>
                ) : null}
                <span className="block text-xs text-[var(--platform-ink-muted)]">
                    {date}
                    <span className="sm:hidden">
                        {' '}
                        · {place} · {t('performance')} {change.performance}
                    </span>
                </span>
            </th>
            <td className="hidden whitespace-nowrap px-2 py-2.5 text-end tabular-nums text-[var(--platform-ink)] sm:table-cell">
                {place}
            </td>
            <td className="hidden px-2 py-2.5 text-end sm:table-cell">
                <span className="inline-flex items-center justify-end gap-1.5 font-semibold tabular-nums text-[var(--platform-ink)]">
                    <RatingMarks title={ratingTitleOf(change.performance)} size={9} />
                    {change.performance}
                </span>
            </td>
            <td className="hidden whitespace-nowrap px-2 py-2.5 text-end sm:table-cell">
                {change.first ? (
                    <span className="text-xs text-[var(--platform-ink-muted)]">
                        {t('firstRating')}
                    </span>
                ) : (
                    <RatingDelta delta={change.delta} />
                )}
            </td>
            <td className="px-2 py-2.5 text-end">
                <RatingBadge rating={change.ratingAfter} title={change.titleAfter} />
                {change.first ? null : (
                    <span className="mt-1 block text-xs sm:hidden">
                        <RatingDelta delta={change.delta} />
                    </span>
                )}
                {retitled ? (
                    <span className="mt-1 block text-[0.7rem] font-semibold text-[var(--platform-ink-muted-strong)]">
                        {change.first
                            ? t('startsAs', { title: t(`titles.${change.titleAfter}`) })
                            : t('became', { title: t(`titles.${change.titleAfter}`) })}
                    </span>
                ) : null}
            </td>
        </tr>
    );
}
