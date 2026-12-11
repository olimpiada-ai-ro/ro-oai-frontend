'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
    Area,
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceArea,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
    type TooltipContentProps,
} from 'recharts';

import { RatingBadge } from '@/components/rating/rating-badge';
import { RatingMarks, ratingMarksWidth } from '@/components/rating/rating-marks';
import { useIsMobile } from '@/hooks/use-mobile';
import {
    formatRatingDelta,
    RATING_LADDER,
    RATING_STEP,
    ratingTitleColor,
    ratingTitleOf,
    type RatingChange,
    type RatingTitle,
} from '@/lib/rating';

export type RatingChartPoint = {
    index: number;
    rating: number;
    performance: number | null;
    /** The estimated range of the level; none before the first round. */
    range: [number, number] | null;
    change: RatingChange | null;
};

/** The chart's points: the start value, then the rating after each round. */
export function ratingChartPoints(history: RatingChange[], start: number): RatingChartPoint[] {
    if (history.length === 0) return [];
    return [
        { index: 0, rating: start, performance: null, range: null, change: null },
        ...history.map((change, i) => ({
            index: i + 1,
            rating: change.ratingAfter,
            performance: change.performance,
            range: [change.low, change.high] as [number, number],
            change,
        })),
    ];
}

/**
 * A y range on the titles' own steps, with room above the highest value so that the next
 * title is always in view, and a tick on every step.
 */
export function ratingChartScale(values: number[]): { domain: [number, number]; ticks: number[] } {
    const safe = values.length === 0 ? [1000] : values;
    const low = Math.floor((Math.min(...safe) - 60) / RATING_STEP) * RATING_STEP;
    const high = Math.ceil((Math.max(...safe) + 120) / RATING_STEP) * RATING_STEP;
    const ticks: number[] = [];
    for (let tick = low; tick <= high; tick += RATING_STEP) ticks.push(tick);
    return { domain: [low, high], ticks };
}

/** The part of each title's range that falls inside the chart. */
export function ratingChartBands(
    domain: [number, number],
): { title: RatingTitle; from: number; to: number }[] {
    return RATING_LADDER.map(({ title, min }, index) => {
        const next = RATING_LADDER[index + 1]?.min ?? Number.POSITIVE_INFINITY;
        return {
            title,
            from: Math.max(min ?? Number.NEGATIVE_INFINITY, domain[0]),
            to: Math.min(next, domain[1]),
        };
    }).filter((band) => band.to > band.from);
}

const BAND_LABEL_WIDTH = 156;

/**
 * The rating after each round, drawn over the titles (task RT-04): a band per title, the
 * rating as a line whose points take their title's colour, each round's performance as a
 * diamond and, behind them, the range the level is estimated to be in. The rounds table
 * under the chart carries every value shown here.
 */
export function RatingChart({
    points,
    showPerformance,
    showRange,
    roundName,
    formatDate,
    formatShortDate,
}: {
    points: RatingChartPoint[];
    showPerformance: boolean;
    showRange: boolean;
    roundName: (change: RatingChange) => string;
    formatDate: (value: string) => string;
    formatShortDate: (value: string) => string;
}) {
    const t = useTranslations('rating');
    const compact = useIsMobile(640);
    const { domain, ticks } = useMemo(
        () =>
            ratingChartScale(
                points.flatMap((point) => [
                    point.rating,
                    ...(showPerformance && point.performance !== null ? [point.performance] : []),
                ]),
            ),
        [points, showPerformance],
    );
    const bands = useMemo(() => ratingChartBands(domain), [domain]);
    const data = useMemo(
        () =>
            points.map((point) => ({
                ...point,
                performance: showPerformance ? point.performance : null,
                range: showRange
                    ? point.range && [
                          Math.max(domain[0], point.range[0]),
                          Math.min(domain[1], point.range[1]),
                      ]
                    : null,
            })),
        [points, showPerformance, showRange, domain],
    );

    return (
        <figure className="space-y-2">
            <figcaption className="sr-only">{t('chartLabel')}</figcaption>
            <div className="h-72 w-full sm:h-80" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                        data={data}
                        margin={{
                            top: 20,
                            right: compact ? 14 : BAND_LABEL_WIDTH,
                            bottom: 4,
                            left: 0,
                        }}
                        accessibilityLayer
                        title={t('chartLabel')}
                    >
                        {bands.map((band) => (
                            <ReferenceArea
                                key={band.title}
                                y1={band.from}
                                y2={band.to}
                                fill={ratingTitleColor(band.title)}
                                fillOpacity={0.13}
                                stroke="none"
                                ifOverflow="hidden"
                                zIndex={100}
                            />
                        ))}
                        <CartesianGrid
                            vertical={false}
                            stroke="var(--platform-line)"
                            strokeWidth={1}
                        />
                        {compact
                            ? null
                            : bands.map((band) => (
                                  <ReferenceLine
                                      key={band.title}
                                      y={(band.from + band.to) / 2}
                                      stroke="none"
                                      label={(props: { viewBox?: BandViewBox }) => (
                                          <BandLabel
                                              viewBox={props.viewBox}
                                              title={band.title}
                                              name={t(`titles.${band.title}`)}
                                          />
                                      )}
                                  />
                              ))}
                        <XAxis
                            dataKey="index"
                            tickLine={false}
                            axisLine={{ stroke: 'var(--platform-line-strong)' }}
                            interval="preserveStartEnd"
                            minTickGap={12}
                            padding={{ left: 16, right: 24 }}
                            tick={{ fill: 'var(--platform-ink-muted)', fontSize: 11 }}
                            tickFormatter={(index: number) => {
                                const change = points[index]?.change;
                                return change ? formatShortDate(change.date) : t('chartStart');
                            }}
                        />
                        <YAxis
                            domain={domain}
                            ticks={ticks}
                            width={44}
                            tickLine={false}
                            axisLine={false}
                            allowDataOverflow
                            tick={{ fill: 'var(--platform-ink-muted)', fontSize: 12 }}
                        />
                        <Tooltip
                            cursor={{ stroke: 'var(--platform-line-strong)', strokeWidth: 1 }}
                            content={(props: TooltipContentProps) => (
                                <RatingTooltip
                                    {...props}
                                    roundName={roundName}
                                    formatDate={formatDate}
                                />
                            )}
                            isAnimationActive={false}
                        />
                        {showRange ? (
                            <Area
                                type="linear"
                                dataKey="range"
                                stroke="none"
                                fill="var(--platform-ink)"
                                fillOpacity={0.09}
                                isAnimationActive={false}
                                activeDot={false}
                                connectNulls={false}
                                legendType="none"
                                tooltipType="none"
                            />
                        ) : null}
                        <Line
                            type="linear"
                            dataKey="rating"
                            stroke="var(--platform-violet)"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            isAnimationActive={false}
                            dot={(props: { cx?: number; cy?: number; index?: number }) => (
                                <RatingDot key={`dot-${props.index}`} {...props} points={points} />
                            )}
                            activeDot={{
                                r: 7,
                                fill: 'var(--platform-violet)',
                                stroke: 'var(--platform-paper)',
                                strokeWidth: 2,
                            }}
                        />
                        {showPerformance ? (
                            <Line
                                type="linear"
                                dataKey="performance"
                                stroke="none"
                                isAnimationActive={false}
                                legendType="none"
                                tooltipType="none"
                                activeDot={false}
                                dot={(props: { cx?: number; cy?: number; index?: number }) => (
                                    <PerformanceMark key={`perf-${props.index}`} {...props} />
                                )}
                            />
                        ) : null}
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </figure>
    );
}

type BandViewBox = { x?: number; y?: number; width?: number; height?: number };

/** A title's mark and name to the right of its band. */
function BandLabel({
    viewBox,
    title,
    name,
}: {
    viewBox?: BandViewBox;
    title: RatingTitle;
    name: string;
}) {
    if (!viewBox || viewBox.x == null || viewBox.y == null || viewBox.width == null) return null;
    const x = viewBox.x + viewBox.width + 12;
    return (
        <g>
            <RatingMarks title={title} size={9} x={x} y={viewBox.y - 4.5} />
            <text
                x={x + ratingMarksWidth(title, 9) + 7}
                y={viewBox.y + 4}
                fontSize={12}
                fontWeight={600}
                fill="var(--platform-ink-muted-strong)"
            >
                {name}
            </text>
        </g>
    );
}

/** A round's point, in the colour of the title the rating had after it. */
function RatingDot({
    cx,
    cy,
    index = 0,
    points,
}: {
    cx?: number;
    cy?: number;
    index?: number;
    points: RatingChartPoint[];
}) {
    const point = points[index];
    if (cx == null || cy == null || !point) return <g />;
    if (!point.change) {
        return (
            <circle
                cx={cx}
                cy={cy}
                r={4}
                fill="var(--platform-paper)"
                stroke="var(--platform-violet)"
                strokeWidth={2}
            />
        );
    }
    return (
        <circle
            cx={cx}
            cy={cy}
            r={5.5}
            fill={ratingTitleColor(ratingTitleOf(point.rating))}
            stroke="var(--platform-paper)"
            strokeWidth={2}
        />
    );
}

/** A round's performance: a hollow diamond, so that it never reads as the rating. */
function PerformanceMark({ cx, cy }: { cx?: number; cy?: number }) {
    if (cx == null || cy == null) return <g />;
    const r = 5.5;
    return (
        <path
            d={`M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`}
            fill="var(--platform-paper)"
            stroke="var(--platform-ink-muted-strong)"
            strokeWidth={1.5}
        />
    );
}

function RatingTooltip({
    active,
    payload,
    roundName,
    formatDate,
}: TooltipContentProps & {
    roundName: (change: RatingChange) => string;
    formatDate: (value: string) => string;
}) {
    const t = useTranslations('rating');
    const point = payload?.[0]?.payload as RatingChartPoint | undefined;
    if (!active || !point) return null;
    const change = point.change;
    return (
        <div className="min-w-52 max-w-72 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-2.5 text-xs shadow-[3px_3px_0_var(--platform-line)]">
            {change ? (
                <>
                    <p className="text-sm font-semibold text-[var(--platform-ink)]">
                        {roundName(change)}
                    </p>
                    <p className="text-[var(--platform-ink-muted)]">{formatDate(change.date)}</p>
                    <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
                        <dt className="text-[var(--platform-ink-muted)]">{t('tipPlace')}</dt>
                        <dd className="text-end font-semibold tabular-nums text-[var(--platform-ink)]">
                            {t('placeOf', { rank: change.rank, fieldSize: change.fieldSize })}
                        </dd>
                        <dt className="text-[var(--platform-ink-muted)]">{t('performance')}</dt>
                        <dd className="text-end font-semibold tabular-nums text-[var(--platform-ink)]">
                            {change.performance}
                        </dd>
                        <dt className="text-[var(--platform-ink-muted)]">{t('tipChange')}</dt>
                        <dd className="text-end font-semibold tabular-nums text-[var(--platform-ink)]">
                            {change.first ? (
                                t('firstRating')
                            ) : (
                                <bdi dir="ltr">{formatRatingDelta(change.delta)}</bdi>
                            )}
                        </dd>
                        <dt className="text-[var(--platform-ink-muted)]">{t('tipRange')}</dt>
                        <dd className="text-end font-semibold tabular-nums text-[var(--platform-ink)]">
                            <bdi dir="ltr">
                                {change.low}–{change.high}
                            </bdi>
                        </dd>
                    </dl>
                    <div className="mt-2">
                        <RatingBadge
                            rating={change.ratingAfter}
                            title={change.titleAfter}
                            showTitle
                        />
                    </div>
                </>
            ) : (
                <>
                    <p className="text-sm font-semibold tabular-nums text-[var(--platform-ink)]">
                        {point.rating}
                    </p>
                    <p className="text-[var(--platform-ink-muted)]">{t('chartStartHint')}</p>
                </>
            )}
        </div>
    );
}
