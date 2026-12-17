import { fetchApi } from '@/lib/api';
import { getServerLocale, getServerLocaleDirection } from '@/lib/i18n-server';
import RoadmapDetails, {
    RoadmapPagePublicResponse,
    RoadmapTreeEntry,
} from '@/components/roadmap-details';
import type { Metadata } from 'next';
import {
    generateGenericOgImageUrl,
    getCanonicalUrl,
    generateMetadata as computeMetadata,
    MetadataConfig,
    SUPPORTED_LOCALES,
    BASE_URL,
} from '@/lib/seo';
import { generateArticleSchema, generateBreadcrumbSchema } from '@/lib/seo/structured-data';
import { StructuredData } from '@/components/structured-data';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AlertTriangle, BookOpen, RotateCcw } from 'lucide-react';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import { generateRoadmapMetadata } from '@/lib/seo/page-metadata';
import { htmlToDescription } from '@/lib/seo/html-description';
import { withMessages } from '@/lib/page-messages';
import { textDirection } from '@/lib/text-direction';
import { ACADEMY_SITE_URL } from '@/lib/sister-sites';

function syllabusCopy(slug: string, locale: string) {
    if (slug !== 'programa') return null;
    if (locale === 'ro')
        return {
            title: 'Programa ONIA pentru etapa județeană și cea națională',
            description:
                'Ce se cere la Olimpiada Națională de Inteligență Artificială în clasele IX–XII, de la Python și pandas la evaluarea modelelor. Include și temele pentru baraj.',
            academy: 'ro/parcursuri/onia',
            lessons: 'Lecții și simulări ONIA pe Academia AI',
            problems: 'Subiecte ONIA pe etape și clase',
        };
    if (locale === 'en')
        return {
            title: 'Romanian AI Olympiad (ONIA) syllabus for grades 9–12',
            description:
                'Read the syllabus in Romanian for the county round, nationals and team selection. Practice Python, pandas and model evaluation with exercises in English.',
            academy: 'en/tracks/onia',
            lessons: 'ONIA lessons and mock rounds on Academia AI',
            problems: 'ONIA past problems by round and grade',
        };
    return null;
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const locale = await getServerLocale();
    const slug = (await params).slug;
    let page: RoadmapPagePublicResponse;
    try {
        const response = await fetchApi(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/roadmap/pages/${slug}`,
        );
        if (!response.ok) return generateRoadmapMetadata(locale);
        page = (await response.json()) as RoadmapPagePublicResponse;
    } catch {
        return generateRoadmapMetadata(locale);
    }

    const tRoadmap = await getTranslations('roadmap');
    const syllabus = syllabusCopy(page.slug, locale);
    const title = syllabus?.title ?? page.title;
    // Describe the lesson itself so it can be found by what it teaches.
    const summary = htmlToDescription(page.html);
    // Many library entries only contain a PDF link. Name the lesson in its snippet
    // instead of repeating the same download prompt across the entire series.
    const description =
        syllabus?.description ??
        (!summary || (summary.length < 90 && /\bPDF\b/i.test(summary))
            ? htmlToDescription(`${title}. ${tRoadmap('lessonDescription')}`)
            : summary);

    const ogImage = generateGenericOgImageUrl(title, description, { kind: 'roadmap' });

    const config: MetadataConfig = {
        title: syllabus ? title : `${title} - MLCompete`,
        description,
        keywords: [
            title,
            ...tRoadmap('lessonKeywords')
                .split(',')
                .map((keyword) => keyword.trim())
                .filter(Boolean),
        ],
        image: ogImage,
        type: 'website',
        locale,
        alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
        canonicalUrl: getCanonicalUrl(`/roadmap/${page.slug}`, locale),
    };

    return computeMetadata(config);
}

async function RoadmapPage({ params }: { params: Promise<{ slug: string }> }) {
    const slug = (await params).slug;
    const locale = await getServerLocale();
    const t = await getTranslations();

    const [pageResult, treeResult] = await Promise.allSettled([
        fetchApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/roadmap/pages/${slug}`),
        fetchApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/roadmap/tree`),
    ]);

    const pageResponse = pageResult.status === 'fulfilled' ? pageResult.value : null;
    if (pageResponse?.status === 404) notFound();

    let page: RoadmapPagePublicResponse | null = null;
    let tree: RoadmapTreeEntry[] = [];

    if (pageResponse?.ok) {
        try {
            page = (await pageResponse.json()) as RoadmapPagePublicResponse;
        } catch {
            page = null;
        }
    }

    const treeResponse = treeResult.status === 'fulfilled' ? treeResult.value : null;
    if (treeResponse?.ok) {
        try {
            tree = (await treeResponse.json()) as RoadmapTreeEntry[];
        } catch {
            tree = [];
        }
    }

    if (!page) {
        return (
            <PlatformPageShell>
                <PlatformPageHeader
                    eyebrow={t('hero.platformTitle')}
                    icon={BookOpen}
                    title={t('navigation.roadmap')}
                    description={t('roadmap.description')}
                />
                <PlatformEmptyState
                    className="mt-10"
                    icon={AlertTriangle}
                    title={t('common.error')}
                    description={t('roadmap.description')}
                    action={
                        <Link
                            href={`/roadmap/${slug}`}
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white shadow-[4px_4px_0_var(--platform-line)] transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 active:translate-y-px dark:text-[var(--platform-on-accent)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {t('common.retry')}
                        </Link>
                    }
                />
            </PlatformPageShell>
        );
    }

    const syllabus = syllabusCopy(page.slug, locale);
    // Generate Article schema for SEO (server-side)
    const articleSchema = generateArticleSchema(
        {
            title: syllabus?.title ?? page.title,
            description: syllabus?.description,
            slug: page.slug,
            html: page.html,
        },
        locale,
    );

    // Generate Breadcrumb schema for navigation hierarchy
    const localePrefix = `/${locale}`;
    const breadcrumbSchema = generateBreadcrumbSchema([
        { name: t('common.appName'), url: `${BASE_URL}${localePrefix}` },
        { name: t('navigation.roadmap'), url: `${BASE_URL}${localePrefix}/roadmap` },
        { name: page.title, url: `${BASE_URL}${localePrefix}/roadmap/${page.slug}` },
    ]);

    return (
        <PlatformPageShell>
            <StructuredData data={[articleSchema, breadcrumbSchema]} />
            <PlatformPageHeader
                eyebrow={t('path.library.title')}
                icon={BookOpen}
                title={syllabus?.title ?? page.title}
                titleDir={textDirection(
                    syllabus?.title ?? page.title,
                    getServerLocaleDirection(locale),
                )}
                description={
                    syllabus ? (
                        <>
                            {syllabus.description}
                            <span className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--platform-violet)] underline underline-offset-4">
                                <a href={ACADEMY_SITE_URL + syllabus.academy}>{syllabus.lessons}</a>
                                <Link href="/olympiads/onia">{syllabus.problems}</Link>
                            </span>
                        </>
                    ) : (
                        t('roadmap.description')
                    )
                }
            />
            <RoadmapDetails page={page} tree={tree} showTitle={false} />
        </PlatformPageShell>
    );
}

export default withMessages(['path'], RoadmapPage);
