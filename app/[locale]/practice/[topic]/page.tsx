import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, ChevronDown } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { PracticeLinks } from '@/components/practice-links';
import { StructuredData } from '@/components/structured-data';
import { Link } from '@/i18n/routing';
import { guideForTopic, guidePath, isPracticeLocale } from '@/lib/practice-guides';
import { practiceMetadata } from '@/lib/practice-metadata';
import { getFullUrl } from '@/lib/seo/config';
import { generateBreadcrumbSchema } from '@/lib/seo/structured-data';
import { ACADEMY_SITE_URL } from '@/lib/sister-sites';

type Props = { params: Promise<{ locale: string; topic: string }> };

async function resolveGuide(params: Props['params']) {
    const { locale, topic } = await params;
    const guide = guideForTopic(topic);
    if (!guide) notFound();
    const path = guidePath(guide.topic);
    if (!isPracticeLocale(locale)) permanentRedirect(`/en${path}`);
    return { guide, locale, path, canonical: getFullUrl(path, locale) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { guide, locale, path } = await resolveGuide(params);
    return practiceMetadata(
        path,
        locale,
        guide.title[locale],
        guide.description[locale],
        'problems',
    );
}

export default async function PracticePage({ params }: Props) {
    const { guide, locale, canonical } = await resolveGuide(params);
    setRequestLocale(locale);
    const ro = locale === 'ro';
    const catalog = ro ? 'Probleme de machine learning' : 'Machine learning problems';
    const { lesson } = guide;
    const lessonUrl = `${ACADEMY_SITE_URL}${ro ? 'ro/cursuri' : 'en/courses'}/${lesson.course}/${ro ? 'lectii' : 'lessons'}/${lesson.slug}`;
    const breadcrumbs = generateBreadcrumbSchema([
        { name: 'MLCompete', url: getFullUrl('/', locale) },
        { name: catalog, url: getFullUrl('/problems', locale) },
        { name: guide.heading[locale], url: canonical },
    ]);
    const collection = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: guide.heading[locale],
        url: canonical,
        description: guide.description[locale],
        inLanguage: locale,
        isAccessibleForFree: true,
        mainEntity: {
            '@type': 'ItemList',
            itemListElement: guide.tasks.map(({ id, title }, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: title[locale],
                url: getFullUrl(`/problems/${id}`, locale),
            })),
        },
    };

    return (
        <PlatformPageShell>
            <StructuredData data={[breadcrumbs, collection]} />
            <Link
                href="/problems"
                className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline"
            >
                <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
                {catalog}
            </Link>
            <PlatformPageHeader
                icon={BookOpen}
                eyebrow={guide.label[locale]}
                title={guide.heading[locale]}
                description={guide.intro[locale]}
                aside={
                    <a
                        href="#practice"
                        className="inline-flex min-h-11 items-center gap-2 bg-[var(--platform-violet)] px-5 py-3 text-sm font-bold text-white dark:text-[var(--platform-on-accent)]"
                    >
                        {ro ? 'Mergi la probleme' : 'Jump to problems'}
                        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                    </a>
                }
            />
            <div className="my-9 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
                <article className="min-w-0">
                    <h2 className="text-2xl font-bold tracking-tight">{guide.example[locale]}</h2>
                    <p className="mt-3 max-w-[70ch] leading-7">{guide.setup[locale]}</p>
                    <figure className="my-5 overflow-hidden border border-[var(--platform-line-strong)]">
                        <figcaption className="flex flex-wrap items-center justify-between gap-2 bg-[var(--platform-paper-strong)] px-5 py-3 text-sm font-semibold">
                            <span>Python 3</span>
                            <span>
                                {ro ? 'Fără instalări suplimentare' : 'Standard library only'}
                            </span>
                        </figcaption>
                        <pre
                            tabIndex={0}
                            aria-label={ro ? 'Exemplu Python' : 'Python example'}
                            className="overflow-auto bg-[#191932] p-5 text-sm leading-6 text-[#f4f4ff] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--platform-citron)]"
                        >
                            <code>{guide.code}</code>
                        </pre>
                        <div className="px-5 py-4">
                            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[var(--platform-ink-muted)]">
                                {ro ? 'Rezultat' : 'Output'}
                            </p>
                            <pre className="overflow-x-auto text-sm leading-6">
                                <samp>{guide.result}</samp>
                            </pre>
                        </div>
                    </figure>
                    <p className="max-w-[70ch] leading-7">{guide.explanation[locale]}</p>
                    <h2 className="mb-3 mt-8 text-xl font-bold">
                        {ro ? 'Încearcă și tu' : 'Try it yourself'}
                    </h2>
                    {guide.checks.map(({ question, answer }) => (
                        <details
                            key={question.en}
                            className="group border-t border-[var(--platform-line)] last:border-b"
                        >
                            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold">
                                {question[locale]}
                                <ChevronDown
                                    className="size-5 shrink-0 text-[var(--platform-violet)] group-open:rotate-180"
                                    aria-hidden="true"
                                />
                            </summary>
                            <p className="pb-5 leading-7 text-[var(--platform-ink-muted-strong)]">
                                {answer[locale]}
                            </p>
                        </details>
                    ))}
                </article>
                <section id="practice" className="min-w-0 scroll-mt-24">
                    <h2 className="text-2xl font-bold tracking-tight">
                        {ro ? 'Probleme în ordinea recomandată' : 'Problems to try in order'}
                    </h2>
                    <p className="my-3 leading-7">
                        {ro
                            ? 'Citește enunțul, descarcă datele și verifică formatul cerut. Pentru a trimite rezultatul și a primi un scor, intră în contul gratuit.'
                            : 'Read the statement, download the data and check the required format. Sign in with a free account to submit your result and get a score.'}
                    </p>
                    <ol className="my-5 divide-y divide-[var(--platform-line)] border border-[var(--platform-line-strong)] shadow-[5px_5px_0_var(--platform-line)]">
                        {guide.tasks.map(({ id, title, focus }, index) => (
                            <li key={id}>
                                <Link
                                    href={`/problems/${id}`}
                                    className="group grid grid-cols-[auto_1fr_auto] items-start gap-3 p-5 hover:bg-[var(--platform-paper-strong)] focus-visible:outline-2 focus-visible:outline-[var(--platform-focus)]"
                                >
                                    <span
                                        className="font-mono font-bold text-[var(--platform-violet)]"
                                        aria-hidden="true"
                                    >
                                        0{index + 1}
                                    </span>
                                    <span>
                                        <span className="font-bold group-hover:underline">
                                            {title[locale]}
                                        </span>
                                        <span className="mt-2 block text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                            {focus[locale]}
                                        </span>
                                    </span>
                                    <ArrowRight
                                        className="mt-1 size-4 text-[var(--platform-violet)] rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ol>
                    <a
                        href={lessonUrl}
                        className="mt-8 block border-s-4 border-[var(--platform-violet)] bg-[var(--platform-paper-strong)] p-5 hover:underline"
                    >
                        <span className="mb-2 block text-xs font-bold uppercase tracking-wide text-[var(--platform-ink-muted)]">
                            {ro ? 'Lecție pe Academia AI' : 'Academia AI lesson'}
                        </span>
                        <span className="inline-flex items-center gap-2 font-semibold text-[var(--platform-violet)]">
                            {lesson.name[locale]}
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-4 shrink-0 rtl:-rotate-90"
                            />
                        </span>
                    </a>
                </section>
            </div>
            <PracticeLinks locale={locale} current={guide.topic} />
        </PlatformPageShell>
    );
}
