import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ArrowRight, Gauge } from 'lucide-react';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { RatingMarks } from '@/components/rating/rating-marks';
import { TrackIcon, type Track } from '@/components/rating/track-icon';
import { Link } from '@/i18n/routing';
import { getServerLocale } from '@/lib/i18n-server';
import { TIER_BOUNDARIES, TIER_CONFIG, TIER_ORDER } from '@/lib/level/tier-config';
import { fetchPublicApi } from '@/lib/public-api';
import {
    RATING_LADDER,
    RATING_START,
    ratingTitleColor,
    type RatingBoard,
    type RatingTitle,
} from '@/lib/rating';
import { generateRatingGuideMetadata } from '@/lib/seo/page-metadata';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getServerLocale();
    return generateRatingGuideMetadata(locale);
}

/** How many students hold each title now; null when the board cannot be read. */
async function loadTitleCounts(): Promise<Map<RatingTitle, number> | null> {
    try {
        const response = await fetchPublicApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/ratings`, {
            next: { revalidate: 300 },
        });
        if (!response.ok) return null;
        const board = (await response.json()) as Partial<RatingBoard>;
        if (!Array.isArray(board.titles)) return null;
        return new Map(board.titles.map(({ title, count }) => [title, count]));
    } catch (error) {
        console.error('[RatingGuide] Failed to load the title counts:', error);
        return null;
    }
}

const RULES = ['Start', 'Performance', 'Bounded', 'Compete', 'Rounds'] as const;
const QUESTIONS = ['Everyone', 'Down', 'First', 'Range', 'Ties', 'Early', 'Past'] as const;
const TRACKS: readonly Track[] = ['competition', 'practice'];
const COMPARISONS = ['Shows', 'From', 'Moves', 'Reach', 'Grow'] as const;

/**
 * How the rating and the level work and what sets them apart (tasks RT-07 and RT-10): the
 * two side by side, then the titles, the levels, the rating's rules in plain words and the
 * questions people ask. Everything is rendered on the server.
 */
export default async function RatingGuidePage() {
    const [t, tTier, locale, counts] = await Promise.all([
        getTranslations('rating'),
        getTranslations('level.tiers'),
        getServerLocale(),
        loadTitleCounts(),
    ]);
    const number = new Intl.NumberFormat(locale);

    return (
        <PlatformPageShell contentClassName="space-y-10 md:space-y-12">
            <PlatformPageHeader
                eyebrow={t('guide.eyebrow')}
                icon={Gauge}
                title={t('guide.title')}
                description={t('guide.lead')}
            />

            <section aria-labelledby="rating-guide-compare" className="space-y-4">
                <h2
                    id="rating-guide-compare"
                    className="text-xl font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                >
                    {t('guide.compareTitle')}
                </h2>
                <div className="grid gap-6 lg:grid-cols-2">
                    {TRACKS.map((track) => (
                        <section
                            key={track}
                            aria-labelledby={`rating-guide-${track}`}
                            className="platform-panel bg-[var(--platform-paper)]"
                        >
                            <header className="flex items-center gap-3 border-b border-[var(--platform-line)] p-4 sm:px-6">
                                <TrackIcon track={track} className="size-11" />
                                <div className="min-w-0">
                                    <h3
                                        id={`rating-guide-${track}`}
                                        className="text-lg font-semibold leading-tight tracking-[-0.02em] text-[var(--platform-ink)]"
                                    >
                                        {t(`tracks.${track}`)}
                                    </h3>
                                    <p className="mt-0.5 text-sm font-semibold text-[var(--platform-ink-muted-strong)]">
                                        {t(`tracks.${track}What`)}
                                    </p>
                                </div>
                            </header>
                            <dl className="divide-y divide-[var(--platform-line)] px-4 sm:px-6">
                                {COMPARISONS.map((row) => (
                                    <div
                                        key={row}
                                        className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
                                    >
                                        <dt className="text-sm text-[var(--platform-ink-muted)]">
                                            {t(`guide.compare${row}`)}
                                        </dt>
                                        <dd className="text-sm font-semibold leading-6 text-[var(--platform-ink)]">
                                            {track === 'competition'
                                                ? t(`guide.compare${row}Competition`, {
                                                      first: t('titles.NOVICE'),
                                                      last: t('titles.GRANDMASTER'),
                                                  })
                                                : t(`guide.compare${row}Practice`, {
                                                      first: tTier(TIER_ORDER[0]),
                                                      last: tTier(
                                                          TIER_ORDER[TIER_ORDER.length - 1],
                                                      ),
                                                  })}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                </div>
                <p className="max-w-3xl text-base leading-7 text-[var(--platform-ink-muted-strong)]">
                    {t('guide.compareNote')}
                </p>
            </section>

            <section aria-labelledby="rating-guide-ladder" className="space-y-4">
                <div>
                    <h2
                        id="rating-guide-ladder"
                        className="text-xl font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        {t('guide.ladderTitle')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('guide.ladderLead')}
                    </p>
                </div>
                <div className="platform-panel overflow-x-auto bg-[var(--platform-paper)]">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-[var(--platform-line-strong)] text-xs text-[var(--platform-ink-muted-strong)]">
                                <th scope="col" className="h-11 px-4 text-start font-semibold">
                                    {t('guide.ladderColTitle')}
                                </th>
                                <th scope="col" className="h-11 px-4 text-end font-semibold">
                                    {t('guide.ladderColFrom')}
                                </th>
                                {counts ? (
                                    <th scope="col" className="h-11 px-4 text-end font-semibold">
                                        {t('guide.ladderColStudents')}
                                    </th>
                                ) : null}
                            </tr>
                        </thead>
                        <tbody>
                            {[...RATING_LADDER].reverse().map(({ title, min }) => (
                                <tr
                                    key={title}
                                    className="border-b border-[var(--platform-line)] last:border-b-0"
                                >
                                    <th scope="row" className="px-4 py-3 text-start font-semibold">
                                        <span className="inline-flex items-center gap-3">
                                            <span
                                                className="h-5 w-1 shrink-0"
                                                style={{ backgroundColor: ratingTitleColor(title) }}
                                                aria-hidden="true"
                                            />
                                            <span className="inline-flex w-10 shrink-0 justify-start">
                                                <RatingMarks title={title} size={11} />
                                            </span>
                                            <span className="text-[var(--platform-ink)]">
                                                {t(`titles.${title}`)}
                                            </span>
                                        </span>
                                    </th>
                                    <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums text-[var(--platform-ink-muted-strong)]">
                                        {min === null
                                            ? t('guide.ladderBelow', {
                                                  rating: RATING_LADDER[1].min ?? 0,
                                              })
                                            : t('guide.ladderFrom', { rating: min })}
                                    </td>
                                    {counts ? (
                                        <td className="px-4 py-3 text-end font-semibold tabular-nums text-[var(--platform-ink)]">
                                            {number.format(counts.get(title) ?? 0)}
                                        </td>
                                    ) : null}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section aria-labelledby="rating-guide-levels" className="space-y-4">
                <div>
                    <h2
                        id="rating-guide-levels"
                        className="text-xl font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        {t('guide.levelsTitle')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('guide.levelsLead')}
                    </p>
                </div>
                <div className="platform-panel overflow-x-auto bg-[var(--platform-paper)]">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-[var(--platform-line-strong)] text-xs text-[var(--platform-ink-muted-strong)]">
                                <th scope="col" className="h-11 px-4 text-start font-semibold">
                                    {t('guide.levelsColTier')}
                                </th>
                                <th scope="col" className="h-11 px-4 text-end font-semibold">
                                    {t('guide.levelsColLevels')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {[...TIER_ORDER].reverse().map((tier) => (
                                <tr
                                    key={tier}
                                    className="border-b border-[var(--platform-line)] last:border-b-0"
                                >
                                    <th scope="row" className="px-4 py-3 text-start font-semibold">
                                        <span className="inline-flex items-center gap-3 text-[var(--platform-ink)]">
                                            <span className="w-6 text-center" aria-hidden="true">
                                                {TIER_CONFIG[tier].icon}
                                            </span>
                                            {tTier(tier)}
                                        </span>
                                    </th>
                                    <td
                                        dir="ltr"
                                        className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-[var(--platform-ink-muted-strong)] rtl:text-left"
                                    >
                                        {TIER_BOUNDARIES[tier].min}–{TIER_BOUNDARIES[tier].max}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section aria-labelledby="rating-guide-rules" className="space-y-4">
                <h2
                    id="rating-guide-rules"
                    className="text-xl font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                >
                    {t('guide.rulesTitle')}
                </h2>
                <ol className="grid gap-px border border-[var(--platform-line-strong)] bg-[var(--platform-line)] sm:grid-cols-2 lg:grid-cols-3">
                    {RULES.map((rule, index) => (
                        <li key={rule} className="bg-[var(--platform-paper)] p-5">
                            <span className="text-xs font-bold tabular-nums text-[var(--platform-violet)]">
                                {String(index + 1).padStart(2, '0')}
                            </span>
                            <h3 className="mt-2 text-base font-semibold text-[var(--platform-ink)]">
                                {t(`guide.rule${rule}Title`, { start: RATING_START })}
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted)]">
                                {t(`guide.rule${rule}Body`)}
                            </p>
                        </li>
                    ))}
                </ol>
            </section>

            <section aria-labelledby="rating-guide-questions" className="space-y-4">
                <h2
                    id="rating-guide-questions"
                    className="text-xl font-semibold tracking-[-0.02em] text-[var(--platform-ink)]"
                >
                    {t('guide.faqTitle')}
                </h2>
                <dl className="max-w-3xl divide-y divide-[var(--platform-line)] border-y border-[var(--platform-line-strong)]">
                    {QUESTIONS.map((question) => (
                        <div key={question} className="py-4">
                            <dt className="font-semibold text-[var(--platform-ink)]">
                                {t(`guide.faq${question}Question`)}
                            </dt>
                            <dd className="mt-1.5 text-sm leading-6 text-[var(--platform-ink-muted)]">
                                {t(`guide.faq${question}Answer`)}
                            </dd>
                        </div>
                    ))}
                </dl>
                <p className="text-sm text-[var(--platform-ink-muted)]">{t('guide.formula')}</p>
            </section>

            <Link
                href="/leaderboard"
                className="inline-flex min-h-11 items-center gap-2 bg-[var(--platform-ink)] px-5 text-sm font-semibold text-[var(--platform-paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--platform-focus)]"
            >
                {t('guide.boardLink')}
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
        </PlatformPageShell>
    );
}
