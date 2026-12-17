import type {
    CompetitionFilterOption,
    Problem,
    ProblemSort,
    ProblemSource,
    ProblemStatusFilter,
} from '@/lib/types';
import type { Metadata } from 'next';
import type { Category } from '@/components/problem-filter-panel';
import type { Difficulty } from '@/hooks/use-problem-filters';
import { ProblemsPageClient } from '@/components/problems-page-client';
import { fetchApi } from '@/lib/api';
import { localizeCategoryName } from '@/lib/category-names';
import { parseStarterProblemIds, selectStarterProblems } from '@/lib/starter-problems';
import {
    PROBLEM_SORT_HEADER,
    parseProblemSort,
    parseProblemSources,
    parseProblemStatusFilter,
} from '@/lib/problem-catalog';
import { parseSkillTags, skillTagSlug, type SkillTag } from '@/lib/skill-tags';
import { PracticeLinks } from '@/components/practice-links';
import { ProblemStarterRow } from '@/components/problem-starter-row';
import { ProblemSetsRow } from '@/components/problem-sets-row';
import { fetchProblemSets, type ProblemSetSummary } from '@/lib/problem-sets';
import { getTranslations } from 'next-intl/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { AlertTriangle, Lightbulb, ListChecks, RotateCcw } from 'lucide-react';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import { getServerLocale } from '@/lib/i18n-server';
import { generateProblemsListMetadata } from '@/lib/seo/page-metadata';
import { withMessages } from '@/lib/page-messages';

// Types mirroring the home page
type PageProps = {
    searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

type PageResponse<T> = {
    content: T[];
    page: {
        size: number;
        number: number;
        totalElements: number;
        totalPages: number;
    };
};

type CategoryResponse = {
    id: number;
    name: string;
    description: string | null;
    problemCount: number;
};

export async function generateMetadata({ searchParams }: PageProps = {}): Promise<Metadata> {
    const [locale, query] = await Promise.all([getServerLocale(), searchParams]);
    return generateProblemsListMetadata(locale, query);
}

/**
 * Parse search params to extract filter values
 */
function parseSearchParams(
    searchParams: { [key: string]: string | string[] | undefined } | undefined,
) {
    const requestedPage = Number(
        Array.isArray(searchParams?.page) ? searchParams?.page[0] : searchParams?.page,
    );
    const page =
        Number.isFinite(requestedPage) && requestedPage >= 0 ? Math.floor(requestedPage) : 0;

    const requestedSize = Number(
        Array.isArray(searchParams?.size) ? searchParams?.size[0] : searchParams?.size,
    );
    const size =
        Number.isFinite(requestedSize) && requestedSize >= 1 && requestedSize <= 50
            ? Math.floor(requestedSize)
            : 20;

    const search = Array.isArray(searchParams?.search)
        ? searchParams?.search[0]
        : searchParams?.search || '';

    // Parse difficulty array
    const difficultyParam = searchParams?.difficulty;
    const difficulty: Difficulty[] = [];
    if (difficultyParam) {
        const difficultyArray = Array.isArray(difficultyParam)
            ? difficultyParam
            : [difficultyParam];
        difficultyArray.forEach((d) => {
            if (d === 'Easy' || d === 'Medium' || d === 'Hard') {
                difficulty.push(d);
            }
        });
    }

    // Parse categoryIds array
    const categoryIdsParam = searchParams?.categoryIds;
    const categoryIds: number[] = [];
    if (categoryIdsParam) {
        const categoryIdsArray = Array.isArray(categoryIdsParam)
            ? categoryIdsParam
            : [categoryIdsParam];
        categoryIdsArray.forEach((id) => {
            const parsed = parseInt(id, 10);
            if (!isNaN(parsed) && parsed > 0) {
                categoryIds.push(parsed);
            }
        });
    }

    // Parse competitionIds array
    const competitionIdsParam = searchParams?.competitionIds;
    const competitionIds: number[] = [];
    if (competitionIdsParam) {
        const competitionIdsArray = Array.isArray(competitionIdsParam)
            ? competitionIdsParam
            : [competitionIdsParam];
        competitionIdsArray.forEach((id) => {
            const parsed = parseInt(id, 10);
            if (!isNaN(parsed) && parsed > 0) {
                competitionIds.push(parsed);
            }
        });
    }

    const first = (value: string | string[] | undefined) =>
        Array.isArray(value) ? value[0] : value;
    const sourceParam = searchParams?.source;
    const sources = parseProblemSources(
        sourceParam === undefined ? [] : Array.isArray(sourceParam) ? sourceParam : [sourceParam],
    );
    const status = parseProblemStatusFilter(first(searchParams?.status));
    const sort = parseProblemSort(first(searchParams?.sort));
    const tagParam = searchParams?.tag;
    const tags = parseSkillTags(
        tagParam === undefined ? [] : Array.isArray(tagParam) ? tagParam : [tagParam],
    );

    return {
        page,
        size,
        search,
        difficulty,
        categoryIds,
        competitionIds,
        sources,
        status,
        sort,
        tags,
    };
}

/**
 * Build API URL with filter parameters
 */
function buildProblemsApiUrl(
    baseUrl: string,
    page: number,
    size: number,
    search: string,
    difficulty: Difficulty[],
    categoryIds: number[],
    competitionIds: number[],
    sources: ProblemSource[],
    status: ProblemStatusFilter,
    sort: ProblemSort | null,
    tags: SkillTag[] = [],
): URL {
    const url = new URL(`${baseUrl}/problems`);
    url.searchParams.set('page', String(page));
    url.searchParams.set('size', String(size));

    if (search.trim()) {
        url.searchParams.set('search', search.trim());
    }

    difficulty.forEach((d) => {
        url.searchParams.append('difficulty', d);
    });

    categoryIds.forEach((id) => {
        url.searchParams.append('categoryIds', id.toString());
    });

    competitionIds.forEach((id) => {
        url.searchParams.append('competitionIds', id.toString());
    });

    sources.forEach((source) => {
        url.searchParams.append('source', source);
    });

    tags.forEach((tag) => {
        url.searchParams.append('tag', skillTagSlug(tag));
    });

    if (status) {
        url.searchParams.set('status', status);
    }

    if (sort) {
        url.searchParams.set('sort', sort);
    }

    return url;
}

/**
 * Calculate category counts from categories
 */
function calculateCategoryCounts(categories: Category[]): Record<number, number> {
    const counts: Record<number, number> = {};
    categories.forEach((category) => {
        counts[category.id] = category.problemCount;
    });
    return counts;
}

async function ProblemsPage({ searchParams }: PageProps) {
    const t = await getTranslations('problems');
    const tCommon = await getTranslations('common');
    const tCategoryNames = await getTranslations('problems.categoryNames');
    const locale = await getServerLocale();
    const resolvedSearchParams = await searchParams;
    const {
        page,
        size,
        search,
        difficulty,
        categoryIds,
        competitionIds,
        sources,
        status,
        sort,
        tags,
    } = parseSearchParams(resolvedSearchParams);

    // Check if user is authenticated using next-auth
    const session = await getServerSession(authOptions);
    const isAuthenticated = !!session;

    // Fetch problems with filters
    const problemsUrl = buildProblemsApiUrl(
        process.env.NEXT_PUBLIC_API_BASE_URL!,
        page,
        size,
        search,
        difficulty,
        categoryIds,
        competitionIds,
        sources,
        status,
        sort,
        tags,
    );

    // Fetch categories
    const categoriesUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/categories`;

    // Fetch filter counts (difficulty counts)
    const filterCountsUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/problems/filter-counts`;

    // Fetch competitions for filter
    const competitionsUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/problems/filter-competitions`;

    // "Start here" row: only on the unfiltered first page, where newcomers land.
    const showStarterRow =
        page === 0 &&
        !search.trim() &&
        difficulty.length === 0 &&
        categoryIds.length === 0 &&
        competitionIds.length === 0 &&
        sources.length === 0 &&
        tags.length === 0 &&
        !status;
    const starterUrl = buildProblemsApiUrl(
        process.env.NEXT_PUBLIC_API_BASE_URL!,
        0,
        50,
        '',
        ['Easy'],
        [],
        [],
        [],
        null,
        'newest',
    );

    const renderErrorPage = () => (
        <PlatformPageShell>
            <PlatformPageHeader
                eyebrow={t('availableProblems')}
                icon={ListChecks}
                title={t('title')}
                description={t('subtitle')}
            />
            <PlatformEmptyState
                className="mt-10"
                icon={AlertTriangle}
                title={t('errorLoading')}
                action={
                    <Link
                        href="/problems"
                        className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white shadow-[4px_4px_0_var(--platform-line)] transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 active:translate-y-px dark:text-[var(--platform-on-accent)]"
                    >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        {tCommon('retry')}
                    </Link>
                }
            />
        </PlatformPageShell>
    );

    // The problem list is task-critical. Optional filter metadata degrades independently.
    const responses = await Promise.allSettled([
        fetchApi(problemsUrl.toString()),
        fetchApi(categoriesUrl),
        fetchApi(filterCountsUrl),
        fetchApi(competitionsUrl),
        showStarterRow ? fetchApi(starterUrl.toString()) : Promise.resolve(null),
        showStarterRow ? fetchProblemSets(locale) : Promise.resolve(null),
    ]);

    const [
        problemsResult,
        categoriesResult,
        filterCountsResult,
        competitionsResult,
        starterResult,
        problemSetsResult,
    ] = responses;
    // Problem sets are optional too: any failure hides their row.
    const problemSets: ProblemSetSummary[] =
        problemSetsResult.status === 'fulfilled' ? (problemSetsResult.value ?? []) : [];
    const problemsRes = problemsResult.status === 'fulfilled' ? problemsResult.value : null;
    const categoriesRes = categoriesResult.status === 'fulfilled' ? categoriesResult.value : null;
    const filterCountsRes =
        filterCountsResult.status === 'fulfilled' ? filterCountsResult.value : null;
    const competitionsRes =
        competitionsResult.status === 'fulfilled' ? competitionsResult.value : null;

    // Handle errors
    if (!problemsRes?.ok) {
        return renderErrorPage();
    }

    const problemsJson = (await problemsRes.json()) as PageResponse<Problem>;
    // Without a chosen order the backend picks one per student; show the one it used.
    const appliedSort = parseProblemSort(problemsRes.headers.get(PROBLEM_SORT_HEADER)) ?? sort;
    const problems = problemsJson.content;
    const totalPages = problemsJson.page.totalPages;
    const totalElements = problemsJson.page.totalElements;
    const currentPage = problemsJson.page.number;

    // The starter row is optional: any failure simply hides it.
    let starterProblems: Problem[] = [];
    const starterRes = starterResult.status === 'fulfilled' ? starterResult.value : null;
    if (starterRes?.ok) {
        try {
            const starterJson = (await starterRes.json()) as PageResponse<Problem>;
            starterProblems = selectStarterProblems(
                starterJson.content,
                parseStarterProblemIds(process.env.STARTER_PROBLEM_IDS),
            );
        } catch {
            starterProblems = [];
        }
    }

    // Parse categories (may fail if endpoint doesn't exist yet)
    let categories: Category[] = [];
    if (categoriesRes?.ok) {
        try {
            const categoriesJson = (await categoriesRes.json()) as CategoryResponse[];
            categories = categoriesJson.map((cat) => ({
                id: cat.id,
                name: localizeCategoryName(cat.name, (key) => tCategoryNames(key)),
                description: cat.description,
                problemCount: cat.problemCount,
            }));
        } catch {
            // Categories endpoint may not be available yet
            categories = [];
        }
    }

    // Get difficulty counts from API
    let difficultyCounts: Record<Difficulty, number> = { Easy: 0, Medium: 0, Hard: 0 };
    let sourceCounts: Partial<Record<ProblemSource, number>> = {};
    let skillTagCounts: Partial<Record<SkillTag, number>> = {};
    if (filterCountsRes?.ok) {
        try {
            const filterCountsJson = (await filterCountsRes.json()) as {
                difficultyCounts: Record<string, number>;
                sourceCounts?: Partial<Record<ProblemSource, number>>;
                skillTagCounts?: Partial<Record<SkillTag, number>>;
            };
            sourceCounts = filterCountsJson.sourceCounts ?? {};
            skillTagCounts = filterCountsJson.skillTagCounts ?? {};
            // Map the API response to our expected format (EASY -> Easy, etc.)
            difficultyCounts = {
                Easy: filterCountsJson.difficultyCounts?.EASY ?? 0,
                Medium: filterCountsJson.difficultyCounts?.MEDIUM ?? 0,
                Hard: filterCountsJson.difficultyCounts?.HARD ?? 0,
            };
        } catch {
            // Filter counts endpoint may not be available yet
            difficultyCounts = { Easy: 0, Medium: 0, Hard: 0 };
        }
    }

    // Calculate category counts from categories
    const categoryCounts = calculateCategoryCounts(categories);

    // Parse competitions (may fail if endpoint doesn't exist yet)
    let competitions: CompetitionFilterOption[] = [];
    if (competitionsRes?.ok) {
        try {
            const competitionsJson = (await competitionsRes.json()) as CompetitionFilterOption[];
            competitions = competitionsJson ?? [];
        } catch {
            // Competitions endpoint may not be available yet
            competitions = [];
        }
    }

    // Calculate competition counts from the problemCount field
    const competitionCounts: Record<number, number> = {};
    competitions.forEach((competition) => {
        competitionCounts[competition.id] = competition.problemCount ?? 0;
    });

    return (
        <PlatformPageShell>
            <PlatformPageHeader
                eyebrow={t('availableProblems')}
                icon={ListChecks}
                title={t('title')}
                description={t('subtitle')}
                aside={
                    <Link
                        href="/problem-proposals/new"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-transparent px-4 py-2 text-sm font-semibold text-[var(--platform-ink-muted-strong)] outline-none transition-colors duration-150 hover:border-[var(--platform-violet)] hover:bg-[var(--platform-paper-strong)] hover:text-[var(--platform-ink)] focus-visible:ring-4 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 sm:w-auto"
                    >
                        <Lightbulb className="h-4 w-4" aria-hidden="true" />
                        {t('contribution.headerAction')}
                    </Link>
                }
            />
            {showStarterRow && <PracticeLinks locale={locale} />}
            <ProblemStarterRow problems={starterProblems} locale={locale} />
            <ProblemSetsRow sets={problemSets} locale={locale} signedIn={isAuthenticated} />
            <ProblemsPageClient
                initialProblems={problems}
                categories={categories}
                competitions={competitions}
                totalElements={totalElements}
                totalPages={totalPages}
                currentPage={currentPage}
                size={size}
                difficultyCounts={difficultyCounts}
                categoryCounts={categoryCounts}
                competitionCounts={competitionCounts}
                sourceCounts={sourceCounts}
                skillTagCounts={skillTagCounts}
                appliedSort={appliedSort}
                isAuthenticated={isAuthenticated}
            />
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'difficulty', 'filters', 'pagination', 'problems', 'skillTags'],
    ProblemsPage,
);
