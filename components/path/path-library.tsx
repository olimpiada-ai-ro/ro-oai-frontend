import { Library } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';

export type LibraryEntry = {
    id: number;
    title: string;
    slug: string;
    children?: LibraryEntry[];
};

/**
 * The learning library (task T-10): the documents of the former static plan (the
 * syllabus, course notes, tutorials, editorials, national team materials). They stay at
 * their addresses; modules link to the ones they use.
 */
export async function PathLibrary({ entries }: { entries: LibraryEntry[] }) {
    const t = await getTranslations('path.library');
    if (entries.length === 0) return null;

    return (
        <section aria-labelledby="path-library-heading" className="mt-14">
            <h2
                id="path-library-heading"
                className="flex items-center gap-2 text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
            >
                <Library className="h-6 w-6 text-[var(--platform-violet)]" aria-hidden="true" />
                {t('title')}
            </h2>
            <p className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                {t('description')}
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {entries.map((entry) => (
                    <div
                        key={entry.id}
                        className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4"
                    >
                        <Link
                            href={`/roadmap/${entry.slug}`}
                            className="font-bold text-[var(--platform-ink)] underline-offset-4 hover:text-[var(--platform-violet-strong)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:hover:text-[var(--platform-violet)]"
                        >
                            {entry.title}
                        </Link>
                        {entry.children && entry.children.length > 0 && (
                            <ul className="mt-2 space-y-1 border-s border-[var(--platform-line)] ps-3">
                                {entry.children.map((child) => (
                                    <li key={child.id}>
                                        <Link
                                            href={`/roadmap/${child.slug}`}
                                            className="inline-flex min-h-9 items-center text-sm text-[var(--platform-ink-muted-strong)] underline-offset-4 hover:text-[var(--platform-violet-strong)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:hover:text-[var(--platform-violet)]"
                                        >
                                            {child.title}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}
