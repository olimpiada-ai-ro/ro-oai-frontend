import { InlineUserName } from '@/components/inline-user-name';
import type { ReactNode } from 'react';
import { ArrowRight, Dumbbell, Gauge, type LucideIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { AutoScrollGroup, AutoScrollStrip, AutoScrollToggle } from '@/components/auto-scroll';
import { CountryFlag } from '@/components/country-flag';
import { RatingMarks } from '@/components/rating/rating-marks';
import { UserAvatar } from '@/components/user-avatar';
import { Link } from '@/i18n/routing';
import { getProfileUrl } from '@/lib/profile-utils';
import { ratingTitleColor } from '@/lib/rating';
import type { LeadingCompetitor, LeadingSolver, TopLeaders } from '@/lib/top-leaders';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

const cardClass =
    'group relative flex h-28 w-[min(23rem,86vw)] items-center gap-2.5 border border-[color:var(--home-line)] bg-[var(--home-paper)] px-3 outline-none sm:gap-3 sm:px-4 transition-colors duration-200 hover:border-[color:var(--home-line-strong)] focus-visible:border-[color:var(--home-coral)] focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--home-coral)]';

/**
 * The first ten by rating and the first ten by points (task RT-12), as two rows of cards
 * that move by themselves. Each row ends with a place kept for the reader, which leads to
 * the competitions or to the problems.
 */
export async function HomeLeadersSection({
    leaders,
    locale,
}: {
    leaders: TopLeaders;
    locale: Locale;
}) {
    const [t, tRating] = await Promise.all([getTranslations('leaders'), getTranslations('rating')]);
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    const { competitors, solvers } = leaders;

    return (
        <section
            aria-labelledby="home-leaders-heading"
            className="overflow-hidden border-b border-[color:var(--home-line)] bg-[var(--home-paper-strong)] py-[clamp(3rem,6vw,5rem)]"
        >
            <AutoScrollGroup>
                <div className="mx-auto flex max-w-[90rem] items-end justify-between gap-6 px-5 sm:px-8 xl:px-12">
                    <div className="min-w-0">
                        <h2
                            id="home-leaders-heading"
                            className="home-display text-balance text-[clamp(2rem,3.6vw,3.5rem)] leading-[1] tracking-[-0.05em] text-[var(--home-ink)]"
                        >
                            {t('title')}
                        </h2>
                        <p className="mt-4 max-w-[56ch] text-pretty text-base leading-7 text-[color:var(--home-ink-muted)]">
                            {t('subtitle')}
                        </p>
                    </div>
                    <AutoScrollToggle
                        pauseLabel={t('pause')}
                        playLabel={t('play')}
                        className="shrink-0 border border-[color:var(--home-line-strong)] text-[var(--home-ink)] hover:bg-[var(--home-paper)]"
                    />
                </div>

                {competitors.length > 0 ? (
                    <LeadersRow
                        icon={Gauge}
                        iconClass="bg-[var(--home-violet)] text-[var(--home-paper)]"
                        title={t('competitors', { count: competitors.length })}
                        href="/leaderboard"
                        linkLabel={t('competitorsLink')}
                    >
                        {competitors.map((leader) => (
                            <CompetitorCard
                                key={leader.userId}
                                leader={leader}
                                placeLabel={t('place', { place: leader.place })}
                                titleName={tRating(`titles.${leader.title}`)}
                                ratingLabel={tRating('board.colRating')}
                            />
                        ))}
                        <InviteCard
                            href="/competitions"
                            title={t('invite')}
                            text={t('inviteCompetition')}
                            cta={t('inviteCompetitionCta')}
                        />
                    </LeadersRow>
                ) : null}

                {solvers.length > 0 ? (
                    <LeadersRow
                        icon={Dumbbell}
                        iconClass="bg-[var(--home-citron)] text-[var(--home-on-accent)]"
                        title={t('solvers', { count: solvers.length })}
                        href="/leaderboard?view=points"
                        linkLabel={t('solversLink')}
                        reverse
                    >
                        {solvers.map((leader) => (
                            <SolverCard
                                key={leader.userId}
                                leader={leader}
                                placeLabel={t('place', { place: leader.place })}
                                solvedLabel={t('solved', { count: leader.solved })}
                                points={number.format(leader.points)}
                                pointsLabel={t('points', { count: Math.round(leader.points) })}
                            />
                        ))}
                        <InviteCard
                            href="/problems"
                            title={t('invite')}
                            text={t('inviteProblems')}
                            cta={t('inviteProblemsCta')}
                        />
                    </LeadersRow>
                ) : null}
            </AutoScrollGroup>
        </section>
    );
}

function LeadersRow({
    icon: Icon,
    iconClass,
    title,
    href,
    linkLabel,
    reverse,
    children,
}: {
    icon: LucideIcon;
    iconClass: string;
    title: string;
    href: string;
    linkLabel: string;
    reverse?: boolean;
    children: ReactNode;
}) {
    return (
        <div className="mt-9">
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 sm:px-8 xl:px-12">
                <h3 className="flex min-w-0 items-center gap-3 text-lg font-semibold tracking-[-0.02em] text-[var(--home-ink)]">
                    <span
                        className={cn('grid size-8 shrink-0 place-items-center', iconClass)}
                        aria-hidden="true"
                    >
                        <Icon className="size-4" />
                    </span>
                    {title}
                </h3>
                <Link
                    href={href}
                    className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--home-ink)] underline decoration-[var(--home-coral)] decoration-2 underline-offset-4 hover:text-[var(--home-violet)]"
                >
                    {linkLabel}
                    <ArrowRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
                        aria-hidden="true"
                    />
                </Link>
            </div>
            <AutoScrollStrip
                label={title}
                reverse={reverse}
                className="mt-3 [mask-image:linear-gradient(to_right,transparent,black_clamp(0.75rem,4vw,2.5rem),black_calc(100%-clamp(0.75rem,4vw,2.5rem)),transparent)]"
                listClassName="gap-3 ps-5 pe-3 sm:ps-8 xl:ps-12"
            >
                {children}
            </AutoScrollStrip>
        </div>
    );
}

function LeaderFace({
    leader,
    placeLabel,
    accent,
}: {
    leader: LeadingCompetitor | LeadingSolver;
    placeLabel: string;
    accent: string;
}) {
    return (
        <>
            <span
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: accent }}
                aria-hidden="true"
            />
            <span className="home-display w-7 shrink-0 text-center text-2xl leading-none tabular-nums tracking-[-0.05em] text-[var(--home-ink)] sm:w-9 sm:text-3xl">
                <span className="sr-only">{placeLabel}</span>
                <span aria-hidden="true">{leader.place}</span>
            </span>
            <UserAvatar
                avatar={leader.avatar}
                fallbackInitials={leader.avatarInitials ?? undefined}
                userId={leader.userId}
                username={leader.username}
                className="h-12 w-12 shrink-0 border-2"
                style={{ borderColor: accent }}
                fallbackClassName="text-sm font-semibold"
            />
        </>
    );
}

function LeaderName({ leader }: { leader: LeadingCompetitor | LeadingSolver }) {
    return (
        <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-semibold text-[var(--home-ink)]" dir="auto">
                <InlineUserName
                    name={leader.username}
                    identityPresentation={leader.identityPresentation}
                    surface="GLOBAL_LEADERBOARD"
                />
            </span>
            {leader.country ? (
                <CountryFlag
                    countryCode={leader.country.code}
                    countryName={leader.country.name}
                    size="sm"
                    showName={false}
                    className="shrink-0"
                />
            ) : null}
        </span>
    );
}

function CompetitorCard({
    leader,
    placeLabel,
    titleName,
    ratingLabel,
}: {
    leader: LeadingCompetitor;
    placeLabel: string;
    titleName: string;
    ratingLabel: string;
}) {
    return (
        <li>
            <Link href={getProfileUrl(leader.userId, leader.username)} className={cardClass}>
                <LeaderFace
                    leader={leader}
                    placeLabel={placeLabel}
                    accent={ratingTitleColor(leader.title)}
                />
                <span className="min-w-0 flex-1">
                    <LeaderName leader={leader} />
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-[color:var(--home-ink-muted)]">
                        <RatingMarks title={leader.title} size={9} />
                        <span className="truncate">{titleName}</span>
                    </span>
                </span>
                <span className="shrink-0 text-end">
                    <span className="block text-xl font-bold leading-none tabular-nums text-[var(--home-ink)]">
                        {leader.rating}
                    </span>
                    <span className="mt-1.5 block text-[0.7rem] leading-none text-[color:var(--home-ink-muted)]">
                        {ratingLabel}
                    </span>
                </span>
            </Link>
        </li>
    );
}

function SolverCard({
    leader,
    placeLabel,
    solvedLabel,
    points,
    pointsLabel,
}: {
    leader: LeadingSolver;
    placeLabel: string;
    solvedLabel: string;
    points: string;
    pointsLabel: string;
}) {
    return (
        <li>
            <Link href={getProfileUrl(leader.userId, leader.username)} className={cardClass}>
                <LeaderFace leader={leader} placeLabel={placeLabel} accent="var(--home-citron)" />
                <span className="min-w-0 flex-1">
                    <LeaderName leader={leader} />
                    <span className="mt-1 block truncate text-xs text-[color:var(--home-ink-muted)]">
                        {solvedLabel}
                    </span>
                </span>
                <span className="shrink-0 text-end">
                    <span className="block text-xl font-bold leading-none tabular-nums text-[var(--home-ink)]">
                        {points}
                    </span>
                    <span className="mt-1.5 block text-[0.7rem] leading-none text-[color:var(--home-ink-muted)]">
                        {pointsLabel}
                    </span>
                </span>
            </Link>
        </li>
    );
}

/** The place after the last one, kept for the reader. */
function InviteCard({
    href,
    title,
    text,
    cta,
}: {
    href: string;
    title: string;
    text: string;
    cta: string;
}) {
    return (
        <li>
            <Link
                href={href}
                className={cn(
                    cardClass,
                    'border-dashed border-[color:var(--home-line-strong)] bg-transparent hover:bg-[var(--home-paper)]',
                )}
            >
                <span
                    className="grid size-12 shrink-0 place-items-center border-2 border-dashed border-[color:var(--home-line-strong)] text-xl font-bold text-[var(--home-violet)]"
                    aria-hidden="true"
                >
                    ?
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[var(--home-ink)]">{title}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-[color:var(--home-ink-muted)]">
                        {text}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--home-violet)]">
                        {cta}
                        <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
                    </span>
                </span>
            </Link>
        </li>
    );
}
