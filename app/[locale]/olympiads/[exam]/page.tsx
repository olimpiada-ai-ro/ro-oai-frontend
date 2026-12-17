import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { StructuredData } from '@/components/structured-data';
import { Link } from '@/i18n/routing';
import { olympiadArchive } from '@/lib/olympiad-archive';
import { practiceMetadata } from '@/lib/practice-metadata';
import { BASE_URL, getFullUrl } from '@/lib/seo/config';
import { generateBreadcrumbSchema } from '@/lib/seo/structured-data';
import { ACADEMY_SITE_URL } from '@/lib/sister-sites';

type Props = { params: Promise<{ locale: string; exam: string }> };

async function resolveArchive(params: Props['params']) {
    const { exam, locale } = await params;
    if (exam !== 'onia' && exam !== 'ioai') notFound();
    const path = `/olympiads/${exam}`;
    if (locale !== 'ro' && locale !== 'en') permanentRedirect(`/en${path}`);
    return { exam, path, locale, archive: olympiadArchive(exam, locale) } as const;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { path, locale, archive } = await resolveArchive(params);
    return practiceMetadata(path, locale, archive.title, archive.description, 'competitions');
}

const link =
    'inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--platform-violet)] underline-offset-4 hover:underline';

export default async function ArchivePage({ params }: Props) {
    const { path, exam, locale, archive } = await resolveArchive(params);
    setRequestLocale(locale);
    const ro = locale === 'ro';
    const onia = exam === 'onia';
    const catalog = ro ? 'Competiții de machine learning' : 'Machine learning competitions';
    const canonical = getFullUrl(path, locale);
    const breadcrumbs = generateBreadcrumbSchema([
        { name: 'MLCompete', url: getFullUrl('/', locale) },
        { name: catalog, url: getFullUrl('/competitions', locale) },
        { name: archive.title, url: canonical },
    ]);
    const collection = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: archive.title,
        description: archive.description,
        inLanguage: locale,
        url: canonical,
        mainEntity: {
            '@type': 'ItemList',
            itemListElement: archive.rounds
                .flatMap((round) => round.problems)
                .map((problem, index) => ({
                    '@type': 'ListItem',
                    name: problem.name,
                    position: index + 1,
                    url: BASE_URL + problem.href,
                })),
        },
    };

    return (
        <PlatformPageShell>
            <StructuredData data={[breadcrumbs, collection]} />
            <Link href="/competitions" className={link + ' mb-4'}>
                <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
                {catalog}
            </Link>
            <PlatformPageHeader
                icon={Trophy}
                eyebrow={ro ? 'Arhiva de probleme' : 'Problem archive'}
                title={archive.title}
                description={archive.description}
            />
            <div className="my-7 max-w-[78ch] border-s-4 border-[var(--platform-violet)] bg-[var(--platform-paper-strong)] px-5 py-4 leading-7">
                <p>{archive.advice}</p>
                {!ro && (
                    <p className="mt-2 text-sm text-[var(--platform-ink-muted)]">
                        Links marked RO open in Romanian.
                        {onia && ' Both county rounds have English problem statements.'}
                    </p>
                )}
            </div>
            <nav
                aria-label={ro ? 'Pregătire' : 'Preparation'}
                className="mb-6 flex flex-wrap gap-x-6"
            >
                <a
                    href={ACADEMY_SITE_URL + (ro ? 'ro/parcursuri/onia' : 'en/tracks/onia')}
                    className={link}
                >
                    {ro
                        ? 'Lecții și simulări pe Academia AI'
                        : 'Lessons and mock rounds on Academia AI'}
                </a>
                {onia && (
                    <Link href="/roadmap/programa" className={link}>
                        {ro ? 'Programa ONIA' : 'ONIA syllabus'}
                    </Link>
                )}
                <Link href={onia ? '/olympiads/ioai' : '/olympiads/onia'} className={link}>
                    {onia
                        ? ro
                            ? 'Probleme IOAI'
                            : 'IOAI practice problems'
                        : ro
                          ? 'Subiecte ONIA'
                          : 'ONIA past problems'}
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
            </nav>
            <div className="grid items-start gap-x-10 gap-y-7 lg:grid-cols-2">
                {archive.rounds.map((round) => (
                    <section
                        key={round.id}
                        className="min-w-0 border-t-2 border-[var(--platform-line-strong)] pt-5"
                    >
                        <h2 className="text-xl font-bold tracking-tight">{round.title}</h2>
                        <p className="my-3 max-w-[65ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {round.tip}
                        </p>
                        {round.problems.length > 0 && (
                            <ul className="divide-y divide-[var(--platform-line)] border-y border-[var(--platform-line)]">
                                {round.problems.map(({ href, name, focus, locale: lang }) => (
                                    <li key={href}>
                                        <a
                                            href={href}
                                            hrefLang={lang}
                                            className="group flex items-center justify-between gap-3 py-3"
                                        >
                                            <span>
                                                <span className="font-bold text-[var(--platform-violet)] underline-offset-4 group-hover:underline">
                                                    <span lang={lang}>{name}</span>
                                                    {lang !== locale && ' (RO)'}
                                                </span>
                                                <span className="mt-1 block text-sm text-[var(--platform-ink-muted)]">
                                                    {focus}
                                                </span>
                                            </span>
                                            <ArrowRight
                                                className="size-4 shrink-0 rtl:rotate-180"
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <a
                            href={round.href}
                            hrefLang={round.locale}
                            className={link + ' mt-1'}
                            aria-label={
                                (ro ? 'Deschide runda ' : 'Open round ') +
                                round.title +
                                (round.locale !== locale ? ' (RO)' : '')
                            }
                        >
                            {ro ? 'Deschide runda' : 'Open round'}
                            {round.locale !== locale && ' (RO)'}
                            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                        </a>
                    </section>
                ))}
            </div>
        </PlatformPageShell>
    );
}
