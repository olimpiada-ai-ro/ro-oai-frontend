import type { Metadata } from 'next';
import { AlertTriangle, ArrowLeft, ArrowRight, Layers, PartyPopper, RotateCcw } from 'lucide-react';
import { getServerSession } from 'next-auth/next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { ProblemList } from '@/components/problem-list';
import { ProblemSetProgressBar } from '@/components/problem-set-card';
import { Link } from '@/i18n/routing';
import { authOptions } from '@/lib/auth';
import { getServerLocale, getServerLocaleDirection } from '@/lib/i18n-server';
import { getProblemContent } from '@/lib/problem-translations';
import { fetchProblemSet, localizeProblemSet, nextProblemInSet } from '@/lib/problem-sets';
import { generateProblemSetMetadata } from '@/lib/seo/page-metadata';
import { isolated, textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

type PageProps = {
    params: Promise<{ slug: string }>;
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const locale = await getServerLocale();
    const { slug } = await params;
    const result = SLUG_PATTERN.test(slug) ? await fetchProblemSet(slug, locale) : null;
    return generateProblemSetMetadata(result?.kind === 'found' ? result.set : null, slug, locale);
}

/** One curated problem set, in order, with the student's progress (task T-06). */
async function ProblemSetPage({ params }: PageProps) {
    const { slug } = await params;
    if (!SLUG_PATTERN.test(slug)) notFound();

    const t = await getTranslations('problemSets');
    const tCommon = await getTranslations('common');
    const locale = (await getServerLocale()) as Locale;
    const [session, result] = await Promise.all([
        getServerSession(authOptions),
        fetchProblemSet(slug, locale),
    ]);

    if (result.kind === 'not-found') notFound();

    const backLink = (
        <Link
            href="/problem-sets"
            className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
        >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            {t('backToSets')}
        </Link>
    );

    if (result.kind === 'error') {
        return (
            <PlatformPageShell>
                {backLink}
                <PlatformEmptyState
                    icon={AlertTriangle}
                    title={t('errorLoadingSet')}
                    action={
                        <Link
                            href={`/problem-sets/${slug}`}
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {tCommon('retry')}
                        </Link>
                    }
                />
            </PlatformPageShell>
        );
    }

    const { set } = result;
    const { title, description } = localizeProblemSet(set, locale);
    const page = getServerLocaleDirection(locale);
    const next = nextProblemInSet(set.problems);
    const started = set.progress.solved + set.progress.improvable + set.progress.attempted > 0;
    const completed = set.problems.length > 0 && next === null;

    return (
        <PlatformPageShell>
            {backLink}
            <PlatformPageHeader
                eyebrow={t('eyebrowSet')}
                icon={Layers}
                title={title}
                titleDir={textDirection(title, page)}
                description={
                    description ? (
                        <bdi dir={textDirection(description, page)}>{description}</bdi>
                    ) : undefined
                }
                aside={
                    <div className="w-full space-y-4 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4 shadow-[5px_5px_0_var(--platform-line)] sm:w-80">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                            {t('problemCount', { count: set.problems.length })}
                        </p>
                        {session ? (
                            <ProblemSetProgressBar progress={set.progress} title={title} />
                        ) : (
                            <p className="text-sm text-[var(--platform-ink-muted)]">
                                {t('signInForProgress')}
                            </p>
                        )}
                        {completed ? (
                            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--platform-ink)]">
                                <PartyPopper
                                    className="h-4 w-4 text-[var(--platform-coral-strong)]"
                                    aria-hidden="true"
                                />
                                {t('completed')}
                            </p>
                        ) : (
                            next && (
                                <Link
                                    href={`/problems/${next.id}`}
                                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 bg-[var(--platform-violet)] px-4 py-2 text-center text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-citron)] hover:bg-[var(--platform-violet-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                                >
                                    <span className="line-clamp-2">
                                        {started && session
                                            ? t('continue', {
                                                  title: isolated(
                                                      getProblemContent(next, locale).title,
                                                      page,
                                                  ),
                                              })
                                            : t('start')}
                                    </span>
                                    <ArrowRight
                                        className="h-4 w-4 shrink-0 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                </Link>
                            )
                        )}
                    </div>
                }
            />

            <section className="mt-10" aria-label={t('problemsInSet')}>
                {set.problems.length === 0 ? (
                    <PlatformEmptyState icon={Layers} title={t('noProblemsYet')} />
                ) : (
                    <ProblemList problems={set.problems} variant="ledger" />
                )}
            </section>
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'difficulty', 'problems', 'skillTags'],
    ProblemSetPage,
);
