import type { Metadata } from 'next';
import { AlertTriangle, Layers, ListChecks, RotateCcw } from 'lucide-react';
import { getServerSession } from 'next-auth/next';
import { getTranslations } from 'next-intl/server';

import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { ProblemSetCard } from '@/components/problem-set-card';
import { Link } from '@/i18n/routing';
import { authOptions } from '@/lib/auth';
import { getServerLocale } from '@/lib/i18n-server';
import { fetchProblemSets } from '@/lib/problem-sets';
import { generateProblemSetsMetadata } from '@/lib/seo/page-metadata';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getServerLocale();
    return generateProblemSetsMetadata(locale);
}

/** Curated problem sets with the student's progress (task T-06). */
export default async function ProblemSetsPage() {
    const t = await getTranslations('problemSets');
    const tCommon = await getTranslations('common');
    const locale = await getServerLocale();
    const [session, sets] = await Promise.all([
        getServerSession(authOptions),
        fetchProblemSets(locale),
    ]);

    const header = (
        <PlatformPageHeader
            eyebrow={t('eyebrow')}
            icon={Layers}
            title={t('title')}
            description={t('description')}
            aside={
                <Link
                    href="/problems"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-transparent px-4 py-2 text-sm font-semibold text-[var(--platform-ink-muted-strong)] outline-none transition-colors duration-150 hover:border-[var(--platform-violet)] hover:bg-[var(--platform-paper-strong)] hover:text-[var(--platform-ink)] focus-visible:ring-4 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 sm:w-auto"
                >
                    <ListChecks className="h-4 w-4" aria-hidden="true" />
                    {t('allProblems')}
                </Link>
            }
        />
    );

    if (sets === null) {
        return (
            <PlatformPageShell>
                {header}
                <PlatformEmptyState
                    className="mt-10"
                    icon={AlertTriangle}
                    title={t('errorLoading')}
                    action={
                        <Link
                            href="/problem-sets"
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white shadow-[4px_4px_0_var(--platform-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {tCommon('retry')}
                        </Link>
                    }
                />
            </PlatformPageShell>
        );
    }

    return (
        <PlatformPageShell>
            {header}
            {sets.length === 0 ? (
                <PlatformEmptyState className="mt-10" icon={Layers} title={t('empty')} />
            ) : (
                <ul className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {sets.map((set) => (
                        <li key={set.id}>
                            <ProblemSetCard set={set} locale={locale} signedIn={!!session} />
                        </li>
                    ))}
                </ul>
            )}
            {!session && sets.length > 0 && (
                <p className="mt-8 text-sm text-[var(--platform-ink-muted)]">
                    {t('signInForProgress')}
                </p>
            )}
        </PlatformPageShell>
    );
}
