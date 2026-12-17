'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { TrackIcon, type Track } from '@/components/rating/track-icon';
import { cn } from '@/lib/utils';

const TRACKS: readonly Track[] = ['competition', 'practice'];

/**
 * The two leaderboards as two equal cards (task RT-10): competing, by rating, and
 * practising, by points. Each says what it measures and, for a signed-in reader, where
 * they stand, so that neither is mistaken for the other.
 */
export function LeaderboardTracks({
    track,
    onChange,
    standing,
}: {
    track: Track;
    onChange: (track: Track) => void;
    /** The reader's own standing in each track, where it is known. */
    standing?: Partial<Record<Track, ReactNode>>;
}) {
    const t = useTranslations('rating.tracks');
    const buttons = useRef<Partial<Record<Track, HTMLButtonElement | null>>>({});

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        const target =
            event.key === 'Home'
                ? TRACKS[0]
                : event.key === 'End'
                  ? TRACKS[TRACKS.length - 1]
                  : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
                    ? TRACKS[(index + 1) % TRACKS.length]
                    : null;
        if (!target) return;
        event.preventDefault();
        buttons.current[target]?.focus();
        onChange(target);
    };

    return (
        <div className="space-y-3">
            <div
                role="tablist"
                aria-label={t('label')}
                className="grid grid-cols-2 items-stretch gap-3 sm:gap-5"
            >
                {TRACKS.map((option, index) => {
                    const selected = option === track;
                    return (
                        <button
                            key={option}
                            ref={(element) => {
                                buttons.current[option] = element;
                            }}
                            type="button"
                            role="tab"
                            id={`tab-${option}`}
                            aria-controls={`tabpanel-${option}`}
                            aria-selected={selected}
                            aria-labelledby={`track-${option}-name`}
                            aria-describedby={`track-${option}-what track-${option}-hint`}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => onChange(option)}
                            onKeyDown={(event) => handleKeyDown(event, index)}
                            className={cn(
                                'relative flex min-w-0 flex-col gap-3 border p-3 text-start transition-colors motion-reduce:transition-none sm:p-5',
                                selected
                                    ? 'border-[var(--platform-ink)] bg-[var(--platform-paper)] shadow-[6px_6px_0_color-mix(in_oklch,var(--platform-line)_75%,transparent)]'
                                    : 'border-[var(--platform-line)] bg-[color-mix(in_oklch,var(--platform-paper-strong)_70%,transparent)] hover:border-[var(--platform-line-strong)] hover:bg-[var(--platform-paper)]',
                            )}
                        >
                            <span
                                className={cn(
                                    'absolute inset-x-0 top-0 h-1',
                                    !selected && 'opacity-0',
                                    option === 'competition'
                                        ? 'bg-[var(--platform-violet)]'
                                        : 'bg-[var(--platform-citron)]',
                                )}
                                aria-hidden="true"
                            />
                            <span className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <TrackIcon
                                    track={option}
                                    className={cn('size-9 sm:size-11', !selected && 'opacity-80')}
                                />
                                <span className="min-w-0">
                                    <span
                                        id={`track-${option}-name`}
                                        className="block text-base font-bold leading-tight tracking-[-0.02em] text-[var(--platform-ink)] sm:text-xl"
                                    >
                                        {t(option)}
                                    </span>
                                    <span
                                        id={`track-${option}-what`}
                                        className="mt-0.5 block text-xs font-semibold text-[var(--platform-ink-muted-strong)] sm:text-sm"
                                    >
                                        {t(`${option}What`)}
                                    </span>
                                </span>
                            </span>
                            <span
                                id={`track-${option}-hint`}
                                className="hidden max-w-[34rem] text-pretty text-sm leading-6 text-[var(--platform-ink-muted)] sm:block"
                            >
                                {t(`${option}Hint`)}
                            </span>
                            {standing?.[option] ? (
                                <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--platform-line)] pt-3 text-xs text-[var(--platform-ink-muted-strong)] sm:text-sm">
                                    {standing[option]}
                                </span>
                            ) : null}
                        </button>
                    );
                })}
            </div>
            {/* A phone's cards have no room for what a track measures: it goes under them. */}
            <p className="text-pretty text-sm leading-6 text-[var(--platform-ink-muted)] sm:hidden">
                {t(`${track}Hint`)}
            </p>
        </div>
    );
}
