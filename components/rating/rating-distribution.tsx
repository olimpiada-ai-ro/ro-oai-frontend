'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { RatingMarks } from '@/components/rating/rating-marks';
import {
    ratingTitleColor,
    ratingTitleGroups,
    ratingTitleOf,
    type RatingBoard,
    type RatingTitleGroup,
} from '@/lib/rating';
import { cn } from '@/lib/utils';

/** The title being looked at and, under a mouse or a finger, its column. */
type Active = { group: number; step: number | null };

/**
 * How the ratings are spread (task RT-05): a column for every 100 points, in the colour of
 * the title those points hold. Pointing at a column, tapping it or reaching its title with
 * the arrow keys shows how many participants hold the title and how many are in the
 * column. All eight titles have a place on it, so the ones nobody holds yet show too.
 */
export function RatingDistribution({
    board,
    own,
}: {
    board: RatingBoard;
    /** The reader's rating, marked on the chart. */
    own?: number;
}) {
    const t = useTranslations('rating');
    const format = useFormatter();
    const groups = useMemo(() => ratingTitleGroups(board), [board]);
    const steps = groups.flatMap((group) => group.steps);
    const highest = Math.max(1, ...steps.map((step) => step.count));
    const lowest = steps[0].from;
    const ownAt = own === undefined ? null : (own - lowest) / (steps.length * 100);
    const ownGroup =
        own === undefined ? 0 : groups.findIndex((g) => g.title === ratingTitleOf(own));

    // A phone shows the table first and opens the chart on request.
    const [expanded, setExpanded] = useState(false);
    const [active, setActive] = useState<Active | null>(null);
    const [tabStop, setTabStop] = useState(Math.max(0, ownGroup));
    const plot = useRef<HTMLDivElement>(null);
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);

    // A tap elsewhere puts the details away: on a phone, nothing else would.
    const open = active !== null;
    useEffect(() => {
        if (!open) return;
        const close = (event: PointerEvent) => {
            if (!plot.current?.contains(event.target as Node)) setActive(null);
        };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [open]);

    const range = (group: RatingTitleGroup) =>
        group.from === null
            ? t('guide.ladderBelow', { rating: group.to ?? 0 })
            : group.to === null
              ? t('guide.ladderFrom', { rating: group.from })
              : `${group.from}–${group.to - 1}`;
    const share = (group: RatingTitleGroup) =>
        t('board.titleShare', {
            percent: format.number(group.share, {
                style: 'percent',
                maximumFractionDigits: group.share < 0.1 ? 1 : 0,
            }),
        });

    const handleClick = (event: MouseEvent<HTMLElement>, group: number) => {
        const step = (event.target as HTMLElement).closest<HTMLElement>('[data-step]')?.dataset
            .step;
        setActive({ group, step: step ? Number(step) : null });
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>, group: number) => {
        const last = groups.length - 1;
        const next = {
            ArrowRight: Math.min(last, group + 1),
            ArrowUp: Math.min(last, group + 1),
            ArrowLeft: Math.max(0, group - 1),
            ArrowDown: Math.max(0, group - 1),
            Home: 0,
            End: last,
        }[event.key];
        if (next !== undefined) {
            event.preventDefault();
            buttons.current[next]?.focus();
        } else if (event.key === 'Escape') {
            setActive(null);
        }
    };

    const shown = active ? groups[active.group] : null;
    const shownStep = shown?.steps.find((step) => step.from === active?.step);

    return (
        <section
            aria-labelledby="rating-distribution-heading"
            className="platform-panel bg-[var(--platform-paper)] p-4 sm:p-5"
        >
            <h3 className="text-sm font-semibold text-[var(--platform-ink)]">
                <span id="rating-distribution-heading" className="hidden sm:inline">
                    {t('board.distributionTitle')}
                </span>
                <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls="rating-distribution-body"
                    onClick={() => setExpanded((value) => !value)}
                    className="-my-2 flex min-h-11 w-full items-center justify-between gap-3 text-start sm:hidden"
                >
                    {t('board.distributionTitle')}
                    <ChevronDown
                        className={cn('size-4 shrink-0', expanded && 'rotate-180')}
                        aria-hidden="true"
                    />
                </button>
            </h3>
            <div id="rating-distribution-body" className={cn(!expanded && 'hidden sm:block')}>
                <p
                    id="rating-distribution-hint"
                    className="mt-1 text-pretty text-xs leading-5 text-[var(--platform-ink-muted)]"
                >
                    {t('board.distributionHint')}
                </p>
                {/* A chart runs from left to right in every language; a class for it would be mirrored. */}
                <div dir="ltr" className="mt-8" style={{ textAlign: 'left' }}>
                    <div
                        ref={plot}
                        role="group"
                        aria-labelledby="rating-distribution-heading"
                        aria-describedby="rating-distribution-hint"
                        className="relative flex h-40 gap-0.5 border-b border-[var(--platform-line-strong)]"
                        onPointerLeave={(event) => {
                            if (event.pointerType === 'mouse') setActive(null);
                        }}
                    >
                        {groups.map((group, index) => (
                            <button
                                key={group.title}
                                ref={(element) => {
                                    buttons.current[index] = element;
                                }}
                                type="button"
                                tabIndex={index === tabStop ? 0 : -1}
                                aria-label={`${t(`titles.${group.title}`)}, ${range(group)}: ${t('board.titleCount', { count: group.count })}${group.count > 0 ? `, ${share(group)}` : ''}`}
                                className="flex h-full min-w-0 items-end gap-0.5 transition-colors duration-150 motion-reduce:transition-none"
                                style={{
                                    flex: `${group.steps.length} 1 0`,
                                    backgroundColor:
                                        active?.group === index
                                            ? `color-mix(in oklab, ${ratingTitleColor(group.title)} 16%, transparent)`
                                            : undefined,
                                }}
                                onFocus={() => {
                                    setTabStop(index);
                                    setActive({ group: index, step: null });
                                }}
                                onBlur={() => setActive(null)}
                                onClick={(event) => handleClick(event, index)}
                                onKeyDown={(event) => handleKeyDown(event, index)}
                            >
                                {group.steps.map((step) => (
                                    <span
                                        key={step.from}
                                        data-step={step.from}
                                        className="flex h-full min-w-0 flex-1 items-end"
                                        onPointerEnter={(event) => {
                                            if (event.pointerType === 'mouse') {
                                                setActive({ group: index, step: step.from });
                                            }
                                        }}
                                    >
                                        <span
                                            className={cn(
                                                'block w-full transition-opacity duration-150 motion-reduce:transition-none',
                                                active && active.group !== index && 'opacity-35',
                                            )}
                                            style={{
                                                height: `${((step.count / highest) * 100).toFixed(1)}%`,
                                                minHeight: step.count > 0 ? 2 : 0,
                                                backgroundColor: ratingTitleColor(group.title),
                                            }}
                                        />
                                    </span>
                                ))}
                            </button>
                        ))}
                        {own !== undefined && ownAt !== null ? (
                            <div
                                className="pointer-events-none absolute -top-5 bottom-0 border-s-2 border-dashed border-[var(--platform-ink-muted-strong)]"
                                style={{ left: `${(ownAt * 100).toFixed(2)}%` }}
                            >
                                <span
                                    className={cn(
                                        'absolute top-0 whitespace-nowrap text-xs font-bold leading-none tabular-nums text-[var(--platform-ink)]',
                                        ownAt > 0.5 ? 'right-2' : 'left-2',
                                    )}
                                >
                                    {t('board.distributionYou', { rating: own })}
                                </span>
                            </div>
                        ) : null}
                        {shown ? (
                            <TitleDetails
                                group={shown}
                                center={centerOf(groups, shown)}
                                range={range(shown)}
                                share={shown.count > 0 ? share(shown) : null}
                                step={
                                    shownStep && shown.count > 0
                                        ? t('board.binLabel', {
                                              from: shownStep.from,
                                              to: shownStep.from + 99,
                                              count: shownStep.count,
                                          })
                                        : null
                                }
                            />
                        ) : null}
                    </div>
                    <div className="flex gap-0.5" aria-hidden="true">
                        {groups.map((group) => (
                            <div
                                key={group.title}
                                className="min-w-0 border-s border-[var(--platform-line-strong)] ps-0.5 pt-1.5 sm:ps-1"
                                style={{ flex: `${group.steps.length} 1 0` }}
                            >
                                <span className="block text-[10px] leading-none tracking-tight tabular-nums text-[var(--platform-ink-muted)] sm:text-[11px]">
                                    {group.steps[0].from}
                                </span>
                                <span className="mt-1.5 block">
                                    <RatingMarks title={group.title} size={7} />
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

/** The middle of a title's columns, as a percentage of the chart's width. */
function centerOf(groups: RatingTitleGroup[], group: RatingTitleGroup): number {
    const all = groups.reduce((sum, { steps }) => sum + steps.length, 0);
    const before = groups
        .slice(0, groups.indexOf(group))
        .reduce((sum, { steps }) => sum + steps.length, 0);
    return ((before + group.steps.length / 2) / all) * 100;
}

/** What a title's columns stand for; the title's own label says the same to a screen reader. */
function TitleDetails({
    group,
    center,
    range,
    share,
    step,
}: {
    group: RatingTitleGroup;
    center: number;
    range: string;
    share: string | null;
    step: string | null;
}) {
    const t = useTranslations('rating');
    return (
        <div
            aria-hidden="true"
            dir="auto"
            data-testid="rating-title-details"
            className="pointer-events-none absolute bottom-full z-20 mb-2 w-52 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-2.5 text-xs shadow-[3px_3px_0_var(--platform-line)]"
            style={{
                textAlign: 'start',
                left: `clamp(0rem, calc(${center.toFixed(2)}% - 6.5rem), calc(100% - 13rem))`,
            }}
        >
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--platform-ink)]">
                <RatingMarks title={group.title} size={10} />
                {t(`titles.${group.title}`)}
            </p>
            <p className="mt-0.5 tabular-nums text-[var(--platform-ink-muted)]">{range}</p>
            <p className="mt-2 text-base font-bold leading-tight tabular-nums text-[var(--platform-ink)]">
                {t('board.titleCount', { count: group.count })}
            </p>
            {share ? <p className="text-[var(--platform-ink-muted)]">{share}</p> : null}
            {step ? (
                <p className="mt-2 border-t border-[var(--platform-line)] pt-2 tabular-nums text-[var(--platform-ink-muted-strong)]">
                    {step}
                </p>
            ) : null}
        </div>
    );
}
