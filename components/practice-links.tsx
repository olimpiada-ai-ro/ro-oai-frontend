import { ArrowRight } from 'lucide-react';

import { Link } from '@/i18n/routing';
import { guidePath, isPracticeLocale, PRACTICE_GUIDES } from '@/lib/practice-guides';
import type { Problem } from '@/lib/types';

const linkStyle =
    'inline-flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--platform-focus)]';

export function PracticeLinks({ locale, current }: { locale: string; current?: string }) {
    if (!isPracticeLocale(locale)) return null;
    const ro = locale === 'ro';
    return (
        <nav
            aria-label={ro ? 'Exerciții de machine learning' : 'Machine learning practice'}
            className="mt-5 flex flex-wrap items-center gap-y-1 border-b border-[var(--platform-line)] pb-4"
        >
            <span className="me-2 py-2 text-sm font-bold text-[var(--platform-ink)]">
                {ro ? 'Exemple în Python' : 'Python examples'}
            </span>
            {PRACTICE_GUIDES.map((guide) =>
                guide.topic === current ? (
                    <span
                        key={guide.topic}
                        aria-current="page"
                        className="inline-flex min-h-11 items-center bg-[var(--platform-paper-strong)] px-3 text-sm font-bold text-[var(--platform-ink)]"
                    >
                        {guide.label[locale]}
                    </span>
                ) : (
                    <Link key={guide.topic} href={guidePath(guide.topic)} className={linkStyle}>
                        {guide.label[locale]}
                    </Link>
                ),
            )}
            {!current && (
                <div className="flex flex-wrap items-center lg:ms-auto">
                    <Link href="/olympiads/onia" className={linkStyle}>
                        {ro ? 'Subiecte ONIA' : 'ONIA past problems'}
                    </Link>
                    <Link href="/olympiads/ioai" className={linkStyle}>
                        {ro ? 'Probleme IOAI' : 'IOAI past problems'}
                    </Link>
                </div>
            )}
        </nav>
    );
}

/** A server-rendered slot keeps the complete guide text out of the problem's JS bundle. */
export function RelatedPractice({
    locale,
    problem,
}: {
    locale: string;
    problem: Pick<Problem, 'id' | 'skillTags' | 'testAccess' | 'isInOngoingCompetition'>;
}) {
    if (!isPracticeLocale(locale) || problem.testAccess || problem.isInOngoingCompetition)
        return null;
    const guides = PRACTICE_GUIDES.filter((guide) =>
        guide.tasks.some((task) => task.id === problem.id),
    );
    if (!guides.length) {
        const tags = problem.skillTags ?? [];
        // Prefer a specific domain over the broader classification/regression task.
        const match = PRACTICE_GUIDES.findLast((guide) =>
            tags.some((tag) => tag.toLowerCase().replaceAll('_', '-') === guide.topic),
        );
        if (match) guides.push(match);
    }
    if (!guides.length) return null;
    return (
        <nav className="border-s-4 border-[var(--platform-violet)] bg-[var(--platform-paper-strong)] p-4">
            <h2 className="px-3 text-lg font-bold">
                {locale === 'ro' ? 'Exemple rezolvate în Python' : 'Worked Python examples'}
            </h2>
            {guides.map((guide) => (
                <Link key={guide.topic} href={guidePath(guide.topic)} className={linkStyle}>
                    {guide.heading[locale]}
                    <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </Link>
            ))}
        </nav>
    );
}
