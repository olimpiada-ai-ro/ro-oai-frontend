import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useLocale } from 'next-intl';

import { LiveDot } from '@/components/live/live-dot';
import { LiveTimeLeft } from '@/components/live/live-time-left';
import { TitleText } from '@/components/title-text';
import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import { getElapsedShare, type LiveCompetition } from '@/lib/live-competitions';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

export type LiveCompetitionsBandLabels = {
    /** The section's heading: "Happening now". */
    title: string;
    /** One sentence under it. */
    subtitle: string;
    /** The short mark on each card: "Live". */
    badge: string;
    /** "Ends"; the relative time follows it. */
    ends: string;
    join: string;
    continue: string;
    /** The mark of a competition the reader takes part in: "Joined". */
    joined: string;
    viewAll: string;
};

type LiveCompetitionsBandProps = {
    /** The running competitions, the most pressing first. */
    competitions: LiveCompetition[];
    /** The server's clock when the page was rendered. */
    serverNow: string;
    labels: LiveCompetitionsBandLabels;
    /** Cards shown at most; the others stay one click away, behind `viewAllHref`. */
    limit?: number;
    /** Where "view all" leads. Left out on the competitions page itself. */
    viewAllHref?: string;
    /** `home` spans the page between the hero and the rest; `page` sits inside a page shell. */
    variant?: 'home' | 'page';
    id?: string;
};

function LiveCard({
    competition,
    featured,
    serverNow,
    labels,
}: {
    competition: LiveCompetition;
    featured: boolean;
    serverNow: string;
    labels: LiveCompetitionsBandLabels;
}) {
    const page = getLocaleDirection(useLocale() as Locale);
    const elapsed = getElapsedShare(
        competition.startTime,
        competition.endTime,
        new Date(serverNow).getTime(),
    );

    return (
        <Link
            href={`/competitions/${competition.id}`}
            data-live-card={featured ? 'featured' : 'regular'}
            className={cn(
                'group relative flex h-full min-h-56 flex-col rounded-[var(--live-card-radius)] border p-5 outline-none transition-transform duration-200 ease-out hover:-translate-y-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[var(--live-focus)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6',
                featured
                    ? 'border-[var(--live-violet)] bg-[var(--live-violet)] text-[var(--live-paper)] [box-shadow:var(--live-card-shadow)]'
                    : 'border-[var(--live-line-strong)] bg-[var(--live-paper)] text-[var(--live-ink)] hover:border-[var(--live-violet)]',
            )}
        >
            <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex min-h-7 items-center gap-2 rounded-[var(--live-card-radius)] bg-[var(--live-signal)] px-2.5 text-[0.6875rem] font-bold uppercase leading-none tracking-[0.12em] text-[var(--live-on-signal)]">
                    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
                        {featured ? (
                            <span className="live-dot-ring absolute inset-0 rounded-full bg-[var(--live-on-signal)]" />
                        ) : null}
                        <span className="relative inline-flex h-full w-full rounded-full bg-[var(--live-on-signal)]" />
                    </span>
                    {labels.badge}
                </span>
                {competition.joined ? (
                    <span
                        className={cn(
                            'inline-flex min-h-7 items-center gap-1.5 rounded-[var(--live-card-radius)] border px-2.5 text-xs font-semibold',
                            featured
                                ? 'border-[color-mix(in_oklch,var(--live-paper)_55%,transparent)] text-[var(--live-paper)]'
                                : 'border-[var(--live-line-strong)] text-[var(--live-ink-muted-strong)]',
                        )}
                    >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {labels.joined}
                    </span>
                ) : null}
            </div>

            <h3
                dir={textDirection(competition.name, page)}
                className="mt-4 line-clamp-3 text-pretty text-xl font-semibold leading-tight tracking-[-0.025em] sm:text-2xl"
            >
                <TitleText text={competition.name} />
            </h3>
            {competition.description ? (
                <p
                    dir={textDirection(competition.description, page)}
                    className={cn(
                        'mt-2 line-clamp-2 text-sm leading-6',
                        featured
                            ? 'text-[var(--live-on-violet-muted)]'
                            : 'text-[var(--live-ink-muted)]',
                    )}
                >
                    {competition.description}
                </p>
            ) : null}

            <div className="mt-auto pt-6">
                <div
                    className={cn(
                        'h-1.5 w-full overflow-hidden rounded-full',
                        featured
                            ? 'bg-[color-mix(in_oklch,var(--live-paper)_28%,transparent)]'
                            : 'bg-[var(--live-line)]',
                    )}
                    aria-hidden="true"
                >
                    <div
                        className={cn(
                            'h-full rounded-full',
                            featured ? 'bg-[var(--live-citron)]' : 'bg-[var(--live-violet)]',
                        )}
                        style={{ width: `${Math.max(2, Math.round(elapsed * 100))}%` }}
                    />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <LiveTimeLeft
                        endTime={competition.endTime}
                        serverNow={serverNow}
                        endsLabel={labels.ends}
                        className={cn(
                            'text-sm font-medium',
                            featured
                                ? 'text-[var(--live-on-violet-muted)]'
                                : 'text-[var(--live-ink-muted-strong)]',
                        )}
                        closingSoonClassName={cn(
                            'font-bold',
                            featured ? 'text-[var(--live-paper)]' : 'text-[var(--live-ink)]',
                        )}
                    />
                    <span
                        className={cn(
                            'inline-flex min-h-10 items-center gap-2 rounded-[var(--live-card-radius)] px-4 text-sm font-bold',
                            featured
                                ? 'bg-[var(--live-citron)] text-[var(--live-on-accent)]'
                                : 'border border-[var(--live-violet)] text-[var(--live-violet)] group-hover:bg-[var(--live-violet)] group-hover:text-[var(--live-paper)]',
                        )}
                    >
                        {competition.joined ? labels.continue : labels.join}
                        <ArrowRight
                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                            aria-hidden="true"
                        />
                    </span>
                </div>
            </div>
        </Link>
    );
}

/**
 * The competitions that run now, as cards: the mark of "live", the name, how much of the
 * window has passed, the time left and the way in ("Continue" for a competition the
 * reader takes part in, "Join" otherwise). The first card, the competition that closes
 * first, is the featured one. Renders nothing when no competition runs.
 */
export function LiveCompetitionsBand({
    competitions,
    serverNow,
    labels,
    limit = 3,
    viewAllHref,
    variant = 'page',
    id = 'live-competitions',
}: LiveCompetitionsBandProps) {
    if (competitions.length === 0) return null;

    const shown = competitions.slice(0, Math.max(1, limit));
    const headingId = `${id}-title`;

    return (
        <section
            id={id}
            aria-labelledby={headingId}
            data-live-band={variant}
            className={cn(
                'live-band scroll-mt-24',
                variant === 'home'
                    ? 'border-y border-[var(--live-line)] bg-[var(--live-paper-strong)] py-10 sm:py-14'
                    : 'mt-8',
            )}
        >
            <div
                className={cn(variant === 'home' && 'mx-auto max-w-[90rem] px-5 sm:px-8 xl:px-12')}
            >
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                    <div className="min-w-0">
                        <h2
                            id={headingId}
                            className="flex items-center gap-3 text-pretty text-2xl font-semibold leading-tight tracking-[-0.03em] text-[var(--live-ink)] sm:text-3xl"
                        >
                            <LiveDot pulse className="h-2.5 w-2.5" />
                            <span>{labels.title}</span>
                            <span className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-[var(--live-card-radius)] border border-[var(--live-line-strong)] px-2 font-mono text-sm font-bold tabular-nums text-[var(--live-ink-muted-strong)]">
                                {competitions.length}
                            </span>
                        </h2>
                        <p className="mt-2 max-w-[62ch] text-pretty text-sm leading-6 text-[var(--live-ink-muted)] sm:text-base">
                            {labels.subtitle}
                        </p>
                    </div>
                    {viewAllHref ? (
                        <Link
                            href={viewAllHref}
                            className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--live-ink)] underline decoration-[var(--live-signal)] decoration-2 underline-offset-4 outline-none transition-colors hover:text-[var(--live-violet)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[var(--live-focus)]"
                        >
                            {labels.viewAll}
                            <ArrowRight
                                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-1"
                                aria-hidden="true"
                            />
                        </Link>
                    ) : null}
                </div>

                <ul
                    className={cn(
                        'mt-7 grid gap-5',
                        shown.length === 2 && 'md:grid-cols-2',
                        shown.length >= 3 && 'md:grid-cols-2 xl:grid-cols-3',
                    )}
                >
                    {shown.map((competition, index) => (
                        <li
                            key={competition.id}
                            className={cn(
                                // An odd third card would sit alone on a row of two.
                                shown.length === 3 && index === 0 && 'md:col-span-2 xl:col-span-1',
                            )}
                        >
                            <LiveCard
                                competition={competition}
                                featured={index === 0}
                                serverNow={serverNow}
                                labels={labels}
                            />
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
