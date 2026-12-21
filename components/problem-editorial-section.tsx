'use client';

import { useDirection } from '@radix-ui/react-direction';
import { usePathname } from 'next/navigation';
import { BookOpenCheck, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ProblemArticlesSection } from '@/components/articles/problem-articles-section';
import { EditorialTab } from '@/components/editorial';
import { EditorialReadTracker } from '@/components/editorial/editorial-read-tracker';
import { Link } from '@/i18n/routing';
import type { ArticleSummary } from '@/lib/articles';
import { hasEditorialContent, type ProblemEditorialState } from '@/lib/problem-guidance';
import { isolated } from '@/lib/text-direction';

/**
 * The editorial on a problem page (task T-18): the official editorial of the problem's
 * round, with its featured solutions, and the community editorials of the problem. Both
 * open after the student's first submission, so they try before they read. Without the
 * editorial's state (an error), the community editorials show as before.
 */
export function ProblemEditorialSection({
    problemId,
    testAccess = false,
    state,
    articles,
    articleCount,
}: {
    problemId: number;
    testAccess?: boolean;
    state: ProblemEditorialState | null;
    articles: ArticleSummary[];
    articleCount: number;
}) {
    const t = useTranslations('problemGuidance.editorial');
    const page = useDirection();
    const pathname = usePathname();

    const community = (
        <ProblemArticlesSection
            articles={articles}
            totalCount={articleCount}
            problemId={problemId}
        />
    );
    if (!state) return community;
    if (!hasEditorialContent(state)) return null;

    if (state.lock) {
        const message =
            state.lock === 'SIMULATION_RUNNING'
                ? t('lockedSimulation')
                : state.lock === 'SIGN_IN'
                  ? t('lockedSignIn')
                  : state.lock === 'ROUND_RUNNING'
                    ? t('lockedRound')
                    : t('lockedAttempt');
        return (
            <section
                aria-labelledby="problem-editorial-heading"
                className="mt-8 border border-dashed border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-5 py-6 sm:px-7"
            >
                <h2
                    id="problem-editorial-heading"
                    className="flex items-center gap-2 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                >
                    <Lock className="h-5 w-5 text-[var(--platform-violet)]" aria-hidden="true" />
                    {t('title')}
                </h2>
                <p className="mt-2 max-w-[65ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                    {message}
                </p>
                <ul className="mt-3 space-y-1 text-sm text-[var(--platform-ink-muted)]">
                    {state.hasOfficial && <li>{t('waitingOfficial')}</li>}
                    {state.communityCount > 0 && (
                        <li>{t('waitingCommunity', { count: state.communityCount })}</li>
                    )}
                </ul>
                {state.lock === 'SIGN_IN' && (
                    <Link
                        href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                        rel="nofollow"
                        className="mt-4 inline-flex min-h-11 items-center border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                    >
                        {t('signIn')}
                    </Link>
                )}
            </section>
        );
    }

    return (
        <>
            {state.official && (
                <section aria-labelledby="problem-official-editorial-heading" className="mt-8">
                    <h2
                        id="problem-official-editorial-heading"
                        className="mb-4 flex items-center gap-2 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)] sm:text-2xl"
                    >
                        <BookOpenCheck
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('officialTitle', {
                            competition: isolated(state.official.competitionName, page),
                        })}
                    </h2>
                    <EditorialReadTracker
                        disabled={testAccess}
                        target={{
                            kind: 'competition',
                            competitionId: state.official.competitionId,
                        }}
                    >
                        <EditorialTab editorial={state.official} />
                    </EditorialReadTracker>
                </section>
            )}
            {community}
        </>
    );
}
