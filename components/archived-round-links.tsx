import { Link } from '@/i18n/routing';
import { olympiadArchive, exams } from '@/lib/olympiad-archive';

/** Direct statement links for past rounds. They remain available without opening a JS tab. */
export function ArchivedRoundLinks({ id, locale }: { id: number; locale: string }) {
    if (locale !== 'ro' && locale !== 'en') return null;
    const ro = locale === 'ro';
    for (const exam of exams) {
        const archive = olympiadArchive(exam, locale);
        const round = archive.rounds.find((item) => item.id === id);
        if (!round || round.locale !== locale) continue;
        return (
            <nav
                aria-label={archive.title}
                className="platform-page-inner mb-12 flex flex-wrap items-center gap-x-6 border-y border-[var(--platform-line)] py-4 text-sm"
            >
                <Link
                    href={`/olympiads/${exam}`}
                    className="inline-flex min-h-11 items-center font-bold text-[var(--platform-violet)] underline-offset-4 hover:underline"
                >
                    {archive.title}
                </Link>
                {round.problems.map(({ href, name, locale: lang, focus }) => (
                    <a
                        key={href}
                        href={href}
                        hrefLang={lang}
                        className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
                    >
                        {name}
                        {round.problems.some(
                            (other) => other.name === name && other.href !== href,
                        ) && ' · ' + focus}
                        {!ro && lang === 'ro' && ' (RO)'}
                    </a>
                ))}
            </nav>
        );
    }
    return null;
}
