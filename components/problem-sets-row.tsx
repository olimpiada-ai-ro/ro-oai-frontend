import { ArrowRight, Layers } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { ProblemSetCard } from '@/components/problem-set-card';
import { Link } from '@/i18n/routing';
import type { ProblemSetSummary } from '@/lib/problem-sets';

type ProblemSetsRowProps = {
    sets: ProblemSetSummary[];
    locale: string;
    signedIn: boolean;
};

/** The first curated problem sets, shown above the unfiltered catalog (task T-06). */
export async function ProblemSetsRow({ sets, locale, signedIn }: ProblemSetsRowProps) {
    if (sets.length === 0) {
        return null;
    }
    const t = await getTranslations('problemSets');

    return (
        <section aria-labelledby="problem-sets-row-title" className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2
                        id="problem-sets-row-title"
                        className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        <Layers
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('rowTitle')}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('rowDescription')}
                    </p>
                </div>
                <Link
                    href="/problem-sets"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
                >
                    {t('viewAll')}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
            </div>
            {/* One swipeable row on phones, so the sets do not push the catalog down. */}
            <ul className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
                {sets.slice(0, 3).map((set) => (
                    <li key={set.id} className="w-[82%] shrink-0 snap-start md:w-auto">
                        <ProblemSetCard set={set} locale={locale} signedIn={signedIn} compact />
                    </li>
                ))}
            </ul>
        </section>
    );
}
