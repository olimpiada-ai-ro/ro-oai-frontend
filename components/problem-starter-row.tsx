import { ArrowRight, Sprout } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import { getProblemContent } from '@/lib/problem-translations';
import { textDirection } from '@/lib/text-direction';
import type { Locale, Problem } from '@/lib/types';

type ProblemStarterRowProps = {
    problems: Problem[];
    locale: Locale;
};

/** "Start here": a short row of easy problems shown above the unfiltered catalog. */
export async function ProblemStarterRow({ problems, locale }: ProblemStarterRowProps) {
    if (problems.length === 0) {
        return null;
    }

    const t = await getTranslations('problems.starter');
    const tDifficulty = await getTranslations('difficulty');

    return (
        <section
            aria-labelledby="problem-starter-title"
            className="mt-8 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 shadow-[5px_5px_0_var(--platform-line)] sm:p-6"
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2
                        id="problem-starter-title"
                        className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        <Sprout
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('title')}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('description')}
                    </p>
                </div>
                <Link
                    href={{ pathname: '/problems', query: { difficulty: 'Easy' } }}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
                >
                    {t('viewAll')}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
            </div>

            <ul className="mt-5 grid gap-3 md:grid-cols-3">
                {problems.map((problem) => {
                    const content = getProblemContent(problem, locale);
                    const page = getLocaleDirection(locale);

                    return (
                        <li key={problem.id}>
                            <Link
                                href={`/problems/${problem.id}`}
                                className="group flex h-full min-h-28 flex-col gap-2 border border-[var(--platform-line)] bg-[var(--platform-paper-strong)] p-4 text-[var(--platform-ink)] transition-colors duration-150 hover:border-[var(--platform-violet)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
                            >
                                <span className="inline-flex w-fit items-center rounded-md bg-[var(--platform-citron)] px-2 py-0.5 text-xs font-bold text-[var(--platform-on-accent)]">
                                    {tDifficulty('easy')}
                                </span>
                                <span
                                    dir={textDirection(content.title, page)}
                                    className="line-clamp-2 font-semibold leading-snug group-hover:text-[var(--platform-violet)]"
                                >
                                    {content.title}
                                </span>
                                <span
                                    dir={textDirection(content.shortDescription, page)}
                                    className="line-clamp-2 text-sm leading-6 text-[var(--platform-ink-muted)]"
                                >
                                    {content.shortDescription}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
