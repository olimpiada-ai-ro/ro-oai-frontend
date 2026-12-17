import type { Metadata } from 'next';
import { AlertTriangle, ArrowRight, Trophy } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
    checkArchivePage,
    isMissingArchivePage,
    loadArchivePage,
    type CatalogQuery,
} from '@/lib/archive-page';
import type { CompetitionUserListResponse, Page } from '@/lib/types';
import { CompetitionsSection } from '@/components/competitions-section';
import { CompetitionModeNotice } from '@/components/competition-mode-notice';
import { AdminTestNotice } from '@/components/admin-test-notice';
import { getCurrentCompetitionState } from '@/lib/current-competition';
import { LiveCompetitionsBand } from '@/components/live/live-competitions-band';
import { getRunningCompetitions, toLiveCompetition } from '@/lib/live-competitions-server';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { getServerLocale } from '@/lib/i18n-server';
import { generateCompetitionsListMetadata } from '@/lib/seo/page-metadata';
import { Link } from '@/i18n/routing';
import { withMessages } from '@/lib/page-messages';
import { WithoutEntranceAnimations } from '@/components/without-entrance-animations';

type PageProps = {
    searchParams?: Promise<CatalogQuery>;
};

function competitionRequest(resolvedSearchParams: CatalogQuery | undefined) {
    const requestedPage = Number(
        Array.isArray(resolvedSearchParams?.page)
            ? resolvedSearchParams.page[0]
            : resolvedSearchParams?.page,
    );
    const requestedSize = Number(
        Array.isArray(resolvedSearchParams?.size)
            ? resolvedSearchParams.size[0]
            : resolvedSearchParams?.size,
    );
    const page =
        Number.isFinite(requestedPage) && requestedPage >= 0 ? Math.floor(requestedPage) : 0;
    const size =
        Number.isFinite(requestedSize) && requestedSize >= 1 && requestedSize <= 50
            ? Math.floor(requestedSize)
            : 9;

    const url = new URL(`${process.env.NEXT_PUBLIC_API_BASE_URL}/competitions`);
    url.searchParams.set('page', String(page));
    url.searchParams.set('size', String(size));
    return { url: url.toString(), size };
}

/**
 * Generate metadata for competitions list page with localized content
 */
export async function generateMetadata({ searchParams }: PageProps = {}): Promise<Metadata> {
    const [locale, query] = await Promise.all([getServerLocale(), searchParams]);
    if (await isMissingArchivePage(query, () => competitionRequest(query).url)) {
        return { robots: { index: false } };
    }
    return generateCompetitionsListMetadata(locale, query);
}

async function CompetitionsPage({ searchParams }: PageProps) {
    const [t, tHosting, tAll, locale, { testAccess }] = await Promise.all([
        getTranslations('competitions.list'),
        getTranslations('competitionHosting.publicCta'),
        getTranslations(),
        getServerLocale(),
        getCurrentCompetitionState(),
    ]);
    const resolvedSearchParams = await searchParams;

    const { url, size } = competitionRequest(resolvedSearchParams);

    // The competitions that run now lead the page as cards, whatever page of the archive
    // they fall on. The layout already asked for them, so this adds no request.
    const runningPromise = getRunningCompetitions();

    let json: Page<CompetitionUserListResponse>;
    try {
        json = (await loadArchivePage<CompetitionUserListResponse>(url)).data;
    } catch (error) {
        console.error('[Competitions] Failed to load competition list:', error);
        return (
            <WithoutEntranceAnimations>
                <PlatformPageShell>
                    <PlatformPageHeader
                        eyebrow={t('title')}
                        icon={Trophy}
                        title={t('title')}
                        description={t('subtitle')}
                    />
                    <PlatformEmptyState className="mt-8" icon={AlertTriangle} title={t('error')} />
                </PlatformPageShell>
            </WithoutEntranceAnimations>
        );
    }

    const totalPages = json.page.totalPages;
    checkArchivePage(resolvedSearchParams, totalPages);
    const currentPage = json.page.number;
    const serverNow = new Date().toISOString();
    const liveCompetitions = (await runningPromise).competitions.map((competition) =>
        toLiveCompetition(competition, locale),
    );
    // The cards are on the first page; no page lists the same competitions a second time
    // among the upcoming and the finished ones.
    const liveIds = new Set(liveCompetitions.map((competition) => competition.id));
    const competitions = json.content.filter((competition) => !liveIds.has(competition.id));

    return (
        <WithoutEntranceAnimations>
            <PlatformPageShell>
                <div className="mb-8">
                    {testAccess && <AdminTestNotice />}
                    <CompetitionModeNotice />
                </div>
                <CompetitionsSection
                    title={'title'}
                    subtitle={'subtitle'}
                    competitions={competitions}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    size={size}
                    basePath="/competitions"
                    showNavigation={true}
                    sectionId="competitions-list"
                    beforeList={
                        currentPage === 0 ? (
                            <>
                                <LiveCompetitionsBand
                                    variant="page"
                                    competitions={liveCompetitions}
                                    serverNow={serverNow}
                                    limit={liveCompetitions.length}
                                    labels={{
                                        title: tAll('competitions.live.title'),
                                        subtitle: tAll('competitions.live.subtitle'),
                                        badge: tAll('competitionMode.badge'),
                                        ends: tAll('competitions.dates.ends'),
                                        join: testAccess
                                            ? t('view')
                                            : tAll('competitions.details.join'),
                                        continue: tAll('common.continue'),
                                        joined: tAll('competitions.status.joined'),
                                        viewAll: tAll('competitions.home.viewAll'),
                                    }}
                                />
                                {(locale === 'ro' || locale === 'en') && (
                                    <nav
                                        aria-label={locale === 'ro' ? 'Antrenament' : 'Practice'}
                                        className="my-5 flex flex-wrap gap-x-6 border-y border-[var(--platform-line)] py-2 text-sm font-bold text-[var(--platform-violet)]"
                                    >
                                        <Link
                                            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                                            href="/practice/machine-learning"
                                        >
                                            {locale === 'ro'
                                                ? 'Prima problemă de machine learning'
                                                : 'Your first machine learning problem'}
                                        </Link>
                                        <Link
                                            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                                            href="/olympiads/onia"
                                        >
                                            {locale === 'ro'
                                                ? 'Subiecte ONIA pe clase'
                                                : 'ONIA past problems by grade'}
                                        </Link>
                                        <Link
                                            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                                            href="/olympiads/ioai"
                                        >
                                            {locale === 'ro'
                                                ? 'Antrenament IOAI'
                                                : 'IOAI practice problems'}
                                        </Link>
                                    </nav>
                                )}
                            </>
                        ) : null
                    }
                    hasLiveCompetitions={liveCompetitions.length > 0}
                />
                <section className="mt-12 grid gap-5 border-y border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
                    <div>
                        <h2 className="text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]">
                            {tHosting('title')}
                        </h2>
                        <p className="mt-2 max-w-[68ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {tHosting('description')}
                        </p>
                    </div>
                    <Link
                        href="/my-competitions/new"
                        className="inline-flex min-h-11 items-center justify-center gap-2 bg-[var(--platform-violet)] px-5 text-sm font-bold text-white dark:text-[var(--platform-on-accent)]"
                    >
                        {tHosting('action')}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                </section>
            </PlatformPageShell>
        </WithoutEntranceAnimations>
    );
}

export default withMessages(
    ['accessibility', 'competitionMode', 'competitions', 'pagination'],
    CompetitionsPage,
);
