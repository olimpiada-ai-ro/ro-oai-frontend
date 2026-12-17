/**
 * Page-Specific Metadata Generators
 *
 * Metadata generators for specific page types with i18n integration
 * Implements SEO key priority: seo.* → UI keys → English → default
 */

import { MetadataConfig, PageMetadata } from './types';
import { generateMetadata, validateMetadataConfig } from './metadata';
import {
    SUPPORTED_LOCALES,
    DEFAULT_LOCALE,
    generateHomeOgImageUrl,
    generateProblemOgImageUrl,
    generateProfileOgImageUrl,
    generateGenericOgImageUrl,
    generateCountryOgImageUrl,
    generateCompetitionOgImageUrl,
    generateInstitutionOgImageUrl,
    getFallbackOgImageUrl,
    SEO_LIMITS,
} from './config';
import { getInstitutionById } from '@/lib/api';
import { getMessages, getServerLocale } from '@/lib/i18n-server';
import { getCanonicalUrl } from './canonical';
import { toProfileSlug } from '@/lib/profile-utils';
import { getProblemAuthorNames } from '@/lib/problem-authors';
import { getProblemContent, type TranslatableProblem } from '@/lib/problem-translations';
import {
    getCompetitionContent,
    type TranslatableCompetition,
} from '@/lib/competition-translations';
import { getCountryDisplayName } from '@/lib/country-display';
import { getUsableAvatarUrl } from '@/lib/user-identity';
import type { CountryOverview, Locale, ProblemAuthor } from '@/lib/types';

// Import types from main types file
type Problem = {
    id: number;
    title: string;
    shortDescription: string;
    longDescription?: string;
    /** The API sends EASY, MEDIUM or HARD. */
    difficulty: string;
    author: string;
    authors?: ProblemAuthor[];
    // Translations; `title` and the descriptions above are the Romanian originals.
    titleEn?: string;
    shortDescriptionEn?: string;
    longDescriptionEn?: string;
    [key: string]: unknown; // Allow dynamic locale fields like title{Locale}
};

type UserProfile = {
    username: string;
    avatar?: string | null;
    firstName: string | null;
    lastName: string | null;
    bio: string | null;
    totalScore: number;
    problemsSolved: number;
    averageScore: number;
    rank: number;
    leaderboardPlaced?: boolean;
    country?: {
        code: string;
    };
    institution?: {
        country?: {
            code: string;
        };
    };
};

type Competition = {
    id: number;
    name: string;
    description: string;
    startTime: string;
    endTime: string;
    participantCount?: number;
    problemCount?: number;
    // Translations; `name` and `description` are the Romanian originals.
    nameEn?: string | null;
    descriptionEn?: string | null;
    [key: string]: unknown; // Allow dynamic locale fields like name{Locale}
};

// ============================================================================
// SEO Translation Resolution Helpers
// ============================================================================

/**
 * Get a nested value from an object using dot notation
 */
function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
    const keys = path.split('.');
    let current: unknown = obj;

    for (const key of keys) {
        if (current === null || current === undefined || typeof current !== 'object') {
            return undefined;
        }
        current = (current as Record<string, unknown>)[key];
    }

    return typeof current === 'string' ? current : undefined;
}

function getOgDisplayTitle(title: string): string {
    return title.replace(/\s+(?:-|[|])\s+MLCompete(?:\s+.*)?$/i, '').trim() || title;
}

/**
 * Cache for English messages to avoid repeated loading
 */
let englishMessagesCache: Record<string, unknown> | null = null;

/**
 * Get English messages for fallback
 */
async function getEnglishMessages(): Promise<Record<string, unknown>> {
    if (englishMessagesCache) {
        return englishMessagesCache;
    }
    try {
        englishMessagesCache = await getMessages(DEFAULT_LOCALE);
        return englishMessagesCache;
    } catch {
        return {};
    }
}

/**
 * Resolve SEO text with fallback chain:
 * 1. seo.{pageType}.{field} in current locale
 * 2. UI key in current locale
 * 3. seo.{pageType}.{field} in English
 * 4. UI key in English
 * 5. Default value
 *
 * @param messages - Current locale messages
 * @param seoKey - SEO-specific key (e.g., 'seo.home.title')
 * @param uiKey - Fallback UI key (e.g., 'hero.title')
 * @param defaultValue - Final fallback value
 * @param locale - Current locale
 */
async function getLocalizedSeoText(
    messages: Record<string, unknown>,
    seoKey: string,
    uiKey: string,
    defaultValue: string,
    locale: string,
): Promise<string> {
    // 1. Try SEO-specific key in current locale
    const seoValue = getNestedValue(messages, seoKey);
    if (seoValue) {
        return seoValue;
    }

    // 2. Try UI key in current locale
    const uiValue = getNestedValue(messages, uiKey);
    if (uiValue) {
        return uiValue;
    }

    // 3. If not English, try English fallback
    if (locale !== DEFAULT_LOCALE) {
        const englishMessages = await getEnglishMessages();

        // 3a. Try SEO key in English
        const enSeoValue = getNestedValue(englishMessages, seoKey);
        if (enSeoValue) {
            return enSeoValue;
        }

        // 3b. Try UI key in English
        const enUiValue = getNestedValue(englishMessages, uiKey);
        if (enUiValue) {
            return enUiValue;
        }
    }

    // 4. Use default value
    if (process.env.NODE_ENV === 'development') {
        console.warn(`[SEO] Missing translation for key: ${seoKey} (locale: ${locale})`);
    }
    return defaultValue;
}

// ============================================================================
// Homepage Metadata
// ============================================================================

/**
 * Generate metadata for homepage with localized content
 * Uses SEO key priority: seo.home.* → hero.* → English → default
 */
export async function generateHomeMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // Use SEO key priority fallback chain
        const title = await getLocalizedSeoText(
            messages,
            'seo.home.title',
            'hero.title',
            'MLCompete - Machine Learning Competition Platform',
            locale,
        );

        const description = await getLocalizedSeoText(
            messages,
            'seo.home.description',
            'hero.subtitle',
            'Explore and solve machine learning challenges. Test your models and climb the leaderboard.',
            locale,
        );

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateHomeOgImageUrl('MLCompete', description);
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'machine learning',
                'ML competition',
                'data science',
                'AI challenges',
                'model evaluation',
                'leaderboard',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate home metadata:', error);
        return generateMetadata(validateMetadataConfig({ locale }));
    }
}

// ============================================================================
// Problem Page Metadata
// ============================================================================

/**
 * A trailing grade such as "(9-10)" or a year such as "2026": often all that tells twin
 * problems, or the same competition in two years, apart.
 */
const TRAILING_TAG = /(?:\s*(\([^()]{1,12}\))|\s+(\d{4}))$/;

/**
 * Page title within `SEO_LIMITS.title.max`: `name` followed by `suffix` when both fit,
 * otherwise `name` alone. A name too long by itself is shortened at a word boundary and
 * keeps its trailing grade or year, so such names keep distinct titles.
 */
export function fitPageTitle(name: string, suffix: string): string {
    const max = SEO_LIMITS.title.max;
    if (name.length + suffix.length <= max) return `${name}${suffix}`;
    if (name.length <= max) return name;

    const tag = TRAILING_TAG.exec(name);
    const kept = tag ? ` ${tag[1] ?? tag[2]}` : '';
    const head = tag ? name.slice(0, tag.index) : name;
    const room = max - kept.length - 1; // one character for the ellipsis
    let cut = head.slice(0, room);
    const lastSpace = cut.lastIndexOf(' ');
    if (head.charAt(room) !== ' ' && lastSpace > room / 2) cut = cut.slice(0, lastSpace);
    // Do not leave a parenthesis open.
    const open = cut.lastIndexOf('(');
    if (open > cut.lastIndexOf(')') && open > room / 2) cut = cut.slice(0, open);

    return `${cut.replace(/[\s,.:;·\-–—]+$/u, '')}…${kept}`;
}

/**
 * Generate metadata for problem page with problem details
 * Uses the same locale resolution as the page body (`getProblemContent`)
 */
export async function generateProblemMetadata(
    problem: Problem,
    locale: string,
): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // `title` is the Romanian original; other locales fall back to English, then Romanian.
        const content = getProblemContent(
            problem as unknown as TranslatableProblem,
            locale as Locale,
        );
        const problemTitle = content.title || problem.title;
        const problemDescription =
            content.shortDescription ||
            content.longDescription ||
            problem.shortDescription ||
            problem.longDescription;

        // The API sends EASY, MEDIUM or HARD; the locale files hold difficulty.easy etc.
        const difficultyKey = problem.difficulty.toLowerCase();
        const difficultyLabel = await getLocalizedSeoText(
            messages,
            'problems.difficulty',
            'problems.difficulty',
            'Difficulty',
            locale,
        );
        const difficultyName = await getLocalizedSeoText(
            messages,
            `difficulty.${difficultyKey}`,
            `difficulty.${difficultyKey}`,
            difficultyKey.charAt(0).toUpperCase() + difficultyKey.slice(1),
            locale,
        );
        const authorNames = getProblemAuthorNames(problem);
        const authorText = authorNames.join(', ') || problem.author;

        const title = fitPageTitle(problemTitle, ` - ${difficultyLabel}: ${difficultyName}`);
        const description =
            problemDescription ||
            `Solve this ${difficultyKey} machine learning challenge by ${authorText}.`;

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateProblemOgImageUrl(problemTitle, problem.difficulty, {
                problemId: problem.id,
                authorLine: authorText ? `By ${authorText}` : undefined,
            });
        } catch (error) {
            console.error('[SEO] Failed to generate problem OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'machine learning',
                'ML problem',
                difficultyKey,
                'data science challenge',
                ...authorNames,
            ],
            image: ogImage,
            type: 'article',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl(`/problems/${problem.id}`, locale),
            author: authorText,
            section: 'Problems',
            tags: [problem.difficulty, 'Machine Learning', 'Competition'],
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate problem metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: problem.title,
                description: problem.shortDescription,
                locale,
            }),
        );
    }
}

// ============================================================================
// Profile Page Metadata
// ============================================================================

/**
 * Generate metadata for user profile page with user stats
 */
export async function generateProfileMetadata(
    profile: UserProfile,
    locale: string,
    options?: {
        countryCode?: string | null;
        /** The owner's setting for search engines (see `withoutIndexing`). */
        searchEngineIndexing?: boolean | null;
    },
): Promise<PageMetadata> {
    const leaderboardPlaced = profile.leaderboardPlaced ?? profile.rank > 0;
    const countryCode =
        options?.countryCode || profile.country?.code || profile.institution?.country?.code;
    const profileOgImage = () =>
        generateProfileOgImageUrl(
            profile.username,
            leaderboardPlaced
                ? {
                      rank: profile.rank,
                      totalScore: profile.totalScore,
                      problemsSolved: profile.problemsSolved,
                  }
                : {},
            {
                countryCode,
                hasAvatar: Boolean(getUsableAvatarUrl(profile.avatar)),
            },
        );

    try {
        const messages = await getMessages(locale as Locale);
        const profileLabel = getNestedValue(messages, 'profile.title') || 'Profile';
        const solvedLabel = getNestedValue(messages, 'profile.problemsSolved') || 'Problems solved';
        const averageScoreLabel =
            getNestedValue(messages, 'profile.averageScore') || 'Average score';
        const rankLabel = getNestedValue(messages, 'profile.rank') || 'Rank';
        const numberFormatter = new Intl.NumberFormat(locale, {
            maximumFractionDigits: 2,
        });

        const title = `${profile.username} - ${profileLabel} - MLCompete`;

        let description: string;

        if (profile.bio) {
            const bio = `${profile.bio.substring(0, 100)}${profile.bio.length > 100 ? '...' : ''}`;
            description =
                locale === 'ro'
                    ? `Descoperă profilul public al utilizatorului ${profile.username} pe MLCompete, activitatea sa în competiții și progresul în învățarea automată. ${bio}`
                    : locale === 'en'
                      ? `Explore ${profile.username}'s public MLCompete profile, machine-learning activity, and competition progress. ${bio}`
                      : bio;
        } else {
            const stats = leaderboardPlaced
                ? ` ${solvedLabel}: ${numberFormatter.format(profile.problemsSolved)}. ${averageScoreLabel}: ${numberFormatter.format(profile.averageScore)}. ${rankLabel}: #${numberFormatter.format(profile.rank)}.`
                : '';
            description =
                locale === 'ro'
                    ? `Descoperă profilul public și progresul în competiții al utilizatorului ${profile.username} pe MLCompete.${stats}`
                    : locale === 'en'
                      ? `Explore ${profile.username}'s public MLCompete profile, machine-learning activity, and competition progress.${stats}`
                      : `${profileLabel}: ${profile.username}.${stats}`;
        }

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = profileOgImage();
        } catch (error) {
            console.error('[SEO] Failed to generate profile OG image URL:', error);
            ogImage = generateGenericOgImageUrl(profile.username, 'Public profile on MLCompete');
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                profile.username,
                'ML profile',
                'machine learning',
                'data scientist',
                'leaderboard',
            ],
            image: ogImage,
            type: 'profile',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl(`/profile/${toProfileSlug(profile.username)}`, locale),
        };

        return withoutIndexing(generateMetadata(config));
    } catch (error) {
        console.error('[SEO] Failed to generate profile metadata:', error);
        const profileLabel = locale === 'ro' ? 'Profil' : 'Profile';
        return withoutIndexing(
            generateMetadata({
                title: `${profile.username} - ${profileLabel} - MLCompete`,
                description:
                    locale === 'ro'
                        ? `Profilul public al utilizatorului ${profile.username} pe platforma MLCompete.`
                        : `${profile.username}'s public profile on MLCompete.`,
                keywords: [profile.username, 'ML profile', 'machine learning'],
                image: profileOgImage(),
                type: 'profile',
                locale,
                alternateLocales: SUPPORTED_LOCALES.filter(
                    (supportedLocale) => supportedLocale !== locale,
                ),
                canonicalUrl: getCanonicalUrl(
                    `/profile/${toProfileSlug(profile.username)}`,
                    locale,
                ),
            }),
        );
    }
}

/**
 * This published version keeps every profile out of search results; its links stay
 * followable so leaderboards remain crawlable. Whether the live site lets search engines
 * list a profile is decided by the search-engine layer it runs, from the owner's
 * `searchEngineIndexing` setting. That layer is not part of this repository (see the
 * README).
 */
function withoutIndexing(metadata: PageMetadata): PageMetadata {
    return { ...metadata, robots: { index: false, follow: true } };
}

// ============================================================================
// Leaderboard Page Metadata
// ============================================================================

/**
 * Generate metadata for leaderboard page
 * Uses SEO key priority: seo.leaderboard.* → leaderboard.* → English → default
 */
export async function generateLeaderboardMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // Use SEO key priority fallback chain
        const title = await getLocalizedSeoText(
            messages,
            'seo.leaderboard.title',
            'leaderboard.title',
            'Leaderboard - MLCompete',
            locale,
        );

        const description = await getLocalizedSeoText(
            messages,
            'seo.leaderboard.description',
            'leaderboard.subtitle',
            'View the top performers in machine learning competitions. See rankings, scores, and achievements.',
            locale,
        );

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
                kind: 'leaderboard',
            });
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'leaderboard',
                'rankings',
                'top performers',
                'machine learning',
                'competition',
                'scores',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/leaderboard', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate leaderboard metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Leaderboard - MLCompete',
                description: 'View the top performers in machine learning competitions',
                locale,
            }),
        );
    }
}

// ============================================================================
// Problems List Page Metadata
// ============================================================================

/**
 * Generate metadata for problems list page
 * Uses SEO key priority: seo.problems.* → problems.* → English → default
 */
export async function generateProblemsListMetadata(
    locale: string,
    _query?: Record<string, string | string[] | undefined>,
): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // Use SEO key priority fallback chain
        const title = await getLocalizedSeoText(
            messages,
            'seo.problems.title',
            'problems.title',
            'Problems - MLCompete',
            locale,
        );

        const description = await getLocalizedSeoText(
            messages,
            'seo.problems.description',
            'problems.subtitle',
            'Explore and solve machine learning challenges.',
            locale,
        );

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
                kind: 'problems',
            });
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'machine learning problems',
                'ML challenges',
                'data science',
                'competitions',
                'algorithms',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/problems', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate problems list metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Problems - MLCompete',
                description: 'Explore and solve machine learning challenges',
                locale,
            }),
        );
    }
}

// ============================================================================
// Problem Sets Metadata (task T-06)
// ============================================================================

/**
 * Generate metadata for the problem sets page
 */
export async function generateProblemSetsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);
        const title = `${messages.problemSets?.title || 'Problem sets'} - MLCompete`;
        const description =
            messages.problemSets?.metaDescription ||
            'Curated machine learning problem sets for ONIA preparation.';

        let ogImage: string;
        try {
            ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
                kind: 'problems',
            });
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        return generateMetadata({
            title,
            description,
            keywords: [
                'problem sets',
                'ONIA',
                'machine learning practice',
                'computer vision',
                'NLP',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/problem-sets', locale),
        });
    } catch (error) {
        console.error('[SEO] Failed to generate problem sets metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Problem sets - MLCompete',
                description: 'Curated machine learning problem sets for ONIA preparation.',
                locale,
            }),
        );
    }
}

/**
 * Generate metadata for one problem set. Unlisted and private sets, and sets that could not
 * be loaded, are not indexed.
 */
export async function generateProblemSetMetadata(
    set: {
        title: string;
        titleEn: string | null;
        description: string | null;
        descriptionEn: string | null;
        visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
    } | null,
    slug: string,
    locale: string,
): Promise<PageMetadata> {
    const canonicalUrl = getCanonicalUrl(`/problem-sets/${slug}`, locale);
    if (!set) {
        return generateMetadata(
            validateMetadataConfig({
                title: 'Problem set - MLCompete',
                description: 'A curated machine learning problem set.',
                locale,
                canonicalUrl,
                noindex: true,
            }),
        );
    }
    const english = locale !== 'ro';
    const setTitle = (english && set.titleEn?.trim()) || set.title;
    const description =
        (english && set.descriptionEn?.trim()) || set.description || 'A curated problem set.';
    const title = `${setTitle} - MLCompete`;

    let ogImage: string;
    try {
        ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
            kind: 'problems',
        });
    } catch {
        ogImage = getFallbackOgImageUrl();
    }

    return generateMetadata(
        validateMetadataConfig({
            title,
            description,
            keywords: ['problem set', 'ONIA', 'machine learning practice'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl,
            noindex: set.visibility !== 'PUBLIC',
        }),
    );
}

// ============================================================================
// ONIA Path Metadata (task T-10)
// ============================================================================

/** The ONIA Path page, which replaced the static learning plan at /roadmap. */
export async function generatePathMetadata(locale: string): Promise<PageMetadata> {
    const canonicalUrl = getCanonicalUrl('/roadmap', locale);
    let title = 'ONIA Path - MLCompete';
    let description =
        'A week-by-week path to ONIA: Academia AI lessons, platform problems and simulations of past rounds, with your progress saved.';
    try {
        const messages = await getMessages(locale as any);
        title = messages.seo?.path?.title || title;
        description = messages.seo?.path?.description || description;
    } catch (error) {
        console.error('[SEO] Failed to load the ONIA Path metadata messages:', error);
    }

    let ogImage: string;
    try {
        ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
            kind: 'roadmap',
        });
    } catch {
        ogImage = getFallbackOgImageUrl();
    }

    return generateMetadata(
        validateMetadataConfig({
            title,
            description,
            keywords: [
                'ONIA',
                'pregătire ONIA',
                'olimpiada de inteligență artificială',
                'plan de învățare',
                'machine learning',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl,
        }),
    );
}

// ============================================================================
// Theory Trainer Metadata (task T-17)
// ============================================================================

/** The theory trainer's landing page at /theory. */
export async function generateTheoryMetadata(locale: string): Promise<PageMetadata> {
    const canonicalUrl = getCanonicalUrl('/theory', locale);
    let title = 'AI theory trainer - MLCompete';
    let description =
        'Daily five-question quizzes, a review of your mistakes and timed simulations on the theory topics of the IOAI syllabus, each with an explanation.';
    try {
        const messages = await getMessages(locale as any);
        title = messages.seo?.theory?.title || title;
        description = messages.seo?.theory?.description || description;
    } catch (error) {
        console.error('[SEO] Failed to load the theory trainer metadata messages:', error);
    }

    let ogImage: string;
    try {
        ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
            kind: 'roadmap',
        });
    } catch {
        ogImage = getFallbackOgImageUrl();
    }

    return generateMetadata(
        validateMetadataConfig({
            title,
            description,
            keywords: [
                'IOAI',
                'ONIA',
                'teorie inteligență artificială',
                'machine learning theory',
                'quiz',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl,
        }),
    );
}

// ============================================================================
// Rating Guide Metadata (task RT-07)
// ============================================================================

/** The page that explains the rating and its titles, at /rating. */
export async function generateRatingGuideMetadata(locale: string): Promise<PageMetadata> {
    const canonicalUrl = getCanonicalUrl('/rating', locale);
    let title = 'How the rating works - MLCompete';
    let description =
        'How the MLCompete rating is worked out from rated machine learning rounds, what each title from Novice to Grandmaster needs, and why a rating moves.';
    try {
        const messages = await getMessages(locale as any);
        title = messages.rating?.guide?.title || title;
        description = messages.rating?.guide?.lead || description;
    } catch (error) {
        console.error('[SEO] Failed to load the rating guide metadata messages:', error);
    }

    let ogImage: string;
    try {
        ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
            kind: 'leaderboard',
        });
    } catch {
        ogImage = getFallbackOgImageUrl();
    }

    return generateMetadata(
        validateMetadataConfig({
            title,
            description,
            keywords: ['rating', 'Elo', 'ONIA', 'machine learning'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl,
        }),
    );
}

/** One module of the ONIA Path; unknown modules are not indexed. */
export async function generatePathModuleMetadata(
    module: {
        position: number;
        title: string;
        titleEn: string | null;
        summary: string | null;
        summaryEn: string | null;
    } | null,
    slug: string,
    locale: string,
): Promise<PageMetadata> {
    const canonicalUrl = getCanonicalUrl(`/roadmap/modules/${slug}`, locale);
    if (!module) {
        return generateMetadata(
            validateMetadataConfig({
                title: 'ONIA Path - MLCompete',
                description: 'A module of the ONIA Path.',
                locale,
                canonicalUrl,
                noindex: true,
            }),
        );
    }
    const english = locale !== 'ro';
    const moduleTitle = (english && module.titleEn?.trim()) || module.title;
    const description =
        (english && module.summaryEn?.trim()) ||
        module.summary ||
        'A module of the ONIA Path: lessons, problems and a checkpoint simulation.';
    const title = `${moduleTitle} - MLCompete`;

    let ogImage: string;
    try {
        ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
            kind: 'roadmap',
        });
    } catch {
        ogImage = getFallbackOgImageUrl();
    }

    return generateMetadata(
        validateMetadataConfig({
            title,
            description,
            keywords: ['ONIA', moduleTitle, 'machine learning', 'Academia AI'],
            image: ogImage,
            type: 'article',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl,
        }),
    );
}

// ============================================================================
// Institutions Page Metadata
// ============================================================================

/**
 * Generate metadata for institutions list page
 */
export async function generateInstitutionsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.institutions?.title || 'Institutions';
        const description =
            messages.institutions?.description || 'Browse and join educational institutions';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'institutions',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['institutions', 'schools', 'universities', 'education', 'Romania'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/institutions', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate institutions metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Institutions - MLCompete',
                description: 'Browse and join educational institutions',
                locale,
            }),
        );
    }
}

// ============================================================================
// Countries Page Metadata
// ============================================================================

/**
 * Generate complete metadata for one country page, including a country-specific
 * social card for both Open Graph and Twitter.
 */
export async function generateCountryDetailMetadata(
    countryCode: string,
    locale: string,
    overview?: CountryOverview | null,
): Promise<PageMetadata> {
    const normalizedCountryCode = countryCode.trim().toUpperCase();
    const messages = await getMessages(locale as Locale);
    const fallbackCountry = {
        code: normalizedCountryCode,
        name: normalizedCountryCode,
        flagEmoji: '',
    };
    const countryName = getCountryDisplayName(overview?.country ?? fallbackCountry, locale);
    const imageCountryName = overview?.country.name || getCountryDisplayName(fallbackCountry, 'en');
    const hasCountyBreakdown = overview?.hasCountyBreakdown ?? normalizedCountryCode === 'RO';
    const description =
        (hasCountyBreakdown
            ? getNestedValue(messages, 'counties.description')
            : getNestedValue(messages, 'institutions.description')) ||
        getNestedValue(messages, 'countries.description') ||
        `Explore educational institutions and competitors from ${countryName} on MLCompete.`;

    const metadata = generateMetadata({
        title: `${countryName} - MLCompete`,
        description,
        keywords: [
            countryName,
            normalizedCountryCode,
            'educational institutions',
            'machine learning community',
            'MLCompete',
        ],
        image: generateCountryOgImageUrl(imageCountryName, normalizedCountryCode),
        type: 'website',
        locale,
        alternateLocales: SUPPORTED_LOCALES.filter((supportedLocale) => supportedLocale !== locale),
        canonicalUrl: getCanonicalUrl(`/countries/${normalizedCountryCode}`, locale),
    });

    // Country directory descriptions are intentionally concise UI copy. Keep
    // that localized text instead of replacing it with the generic platform
    // fallback used by the global SEO length heuristic.
    return {
        ...metadata,
        description,
        openGraph: {
            ...metadata.openGraph,
            description,
        },
        twitter: {
            ...metadata.twitter,
            description,
        },
    };
}

/**
 * Generate metadata for the country directory page.
 */
export async function generateCountriesMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        const title = getNestedValue(messages, 'countries.title') || 'Countries';
        const description =
            getNestedValue(messages, 'countries.description') ||
            getNestedValue(messages, 'institutions.description') ||
            'Explore countries represented on MLCompete, discover their educational institutions, and browse Romania by county on the platform.';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'countries',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: [
                'countries',
                'educational institutions',
                'Romania counties',
                'machine learning community',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/countries', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate countries metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Countries - MLCompete',
                description:
                    'Explore countries represented on MLCompete, discover their educational institutions, and browse Romania by county on the platform.',
                locale,
            }),
        );
    }
}

// ============================================================================
// Counties Page Metadata
// ============================================================================

/**
 * Generate metadata for counties list page
 */
export async function generateCountiesMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.counties?.title || 'Counties';
        const description =
            messages.counties?.description || 'Browse Romanian counties and their statistics';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'countries',
            countryCode: 'RO',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['counties', 'Romania', 'statistics', 'regions', 'education'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/counties', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate counties metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Counties - MLCompete',
                description: 'Browse Romanian counties and their statistics',
                locale,
            }),
        );
    }
}

// ============================================================================
// Rankings Pages Metadata
// ============================================================================

/**
 * Generate metadata for institution rankings page
 */
export async function generateInstitutionRankingsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.rankings?.institutionRankings || 'Institution Rankings';
        const description =
            messages.rankings?.institutionRankingsDescription ||
            'View institutions ranked by member count';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'leaderboard',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['rankings', 'institutions', 'leaderboard', 'top institutions'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/rankings/institutions', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate institution rankings metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Institution Rankings - MLCompete',
                description: 'View institutions ranked by member count',
                locale,
            }),
        );
    }
}

/**
 * Generate metadata for county rankings page
 */
export async function generateCountyRankingsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.rankings?.countyRankings || 'County Rankings';
        const description =
            messages.rankings?.countyRankingsDescription || 'View counties ranked by user count';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'leaderboard',
            countryCode: 'RO',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['rankings', 'counties', 'leaderboard', 'top counties'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/rankings/counties', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate county rankings metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'County Rankings - MLCompete',
                description: 'View counties ranked by user count',
                locale,
            }),
        );
    }
}

// ============================================================================
// My Requests Page Metadata
// ============================================================================

/**
 * Generate metadata for my requests page
 */
export async function generateMyRequestsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.myRequests?.title || 'My Membership Requests';
        const description =
            messages.myRequests?.description ||
            'View and manage your institution membership requests';

        const ogImage = getFallbackOgImageUrl();

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['membership', 'requests', 'institutions', 'applications'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/my-requests', locale),
            noindex: true,
            nofollow: true,
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate my requests metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'My Membership Requests - MLCompete',
                description: 'View and manage your institution membership requests',
                locale,
            }),
        );
    }
}

// ============================================================================
// Roadmap Page Metadata
// ============================================================================

/**
 * Generate metadata for roadmap page
 */
export async function generateRoadmapMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.roadmap?.title || 'Roadmap';
        const description =
            messages.roadmap?.description ||
            'What we are building next and our vision for the platform';

        const ogImage = generateGenericOgImageUrl(title, description, {
            kind: 'roadmap',
        });

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['roadmap', 'future', 'features', 'development', 'vision'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/roadmap', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate roadmap metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Roadmap - MLCompete',
                description: 'What we are building next and our vision for the platform',
                locale,
            }),
        );
    }
}

// ============================================================================
// My Questions Page Metadata
// ============================================================================

/**
 * Generate metadata for my questions page
 */
export async function generateMyQuestionsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.myQuestions?.title || 'My Questions';
        const description =
            messages.myQuestions?.description || 'View and manage your questions about problems';

        const ogImage = getFallbackOgImageUrl();

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['questions', 'help', 'support', 'problems', 'answers'],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/my-questions', locale),
            noindex: true,
            nofollow: true,
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate my questions metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'My Questions - MLCompete',
                description: 'View and manage your questions about problems',
                locale,
            }),
        );
    }
}

// ============================================================================
// Competitions List Page Metadata
// ============================================================================

/**
 * Generate metadata for competitions list page
 * Uses SEO key priority: seo.competitions.* → competitions.* → English → default
 */
export async function generateCompetitionsListMetadata(
    locale: string,
    _query?: Record<string, string | string[] | undefined>,
): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // Use SEO key priority fallback chain
        const title = await getLocalizedSeoText(
            messages,
            'seo.competitions.title',
            'competitions.list.title',
            'Competitions - MLCompete',
            locale,
        );

        const description = await getLocalizedSeoText(
            messages,
            'seo.competitions.description',
            'competitions.list.subtitle',
            'Join machine learning competitions and test your skills against others.',
            locale,
        );

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
                kind: 'competitions',
            });
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'machine learning competitions',
                'ML challenges',
                'data science contests',
                'AI competitions',
                'leaderboard',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/competitions', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate competitions list metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Competitions - MLCompete',
                description: 'Join machine learning competitions and test your skills',
                locale,
            }),
        );
    }
}

// ============================================================================
// Achievements Page Metadata
// ============================================================================

/**
 * Generate metadata for achievements page
 * Uses SEO key priority: seo.achievements.* → achievements.* → English → default
 */
export async function generateAchievementsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);

        // Use SEO key priority fallback chain
        const title = await getLocalizedSeoText(
            messages,
            'seo.achievements.title',
            'achievements.pageTitle',
            'Achievements - MLCompete',
            locale,
        );

        const description = await getLocalizedSeoText(
            messages,
            'seo.achievements.description',
            'achievements.pageDescription',
            'Earn achievements by solving problems, competing, and engaging with the platform.',
            locale,
        );

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateGenericOgImageUrl(getOgDisplayTitle(title), description, {
                kind: 'achievements',
            });
        } catch (error) {
            console.error('[SEO] Failed to generate OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'achievements',
                'badges',
                'rewards',
                'XP',
                'machine learning',
                'gamification',
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/achievements', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate achievements metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Achievements - MLCompete',
                description: 'Earn achievements by solving problems and competing',
                locale,
            }),
        );
    }
}

// ============================================================================
// Login Page Metadata
// ============================================================================

/**
 * Generate metadata for login page
 */
export async function generateLoginMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.auth?.signIn || 'Sign In';
        const description =
            messages.auth?.signInDescription ||
            'Sign in to MLCompete to access competitions, track progress, and compete.';

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['sign in', 'login', 'MLCompete', 'machine learning platform'],
            image: getFallbackOgImageUrl(),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/login', locale),
            noindex: true, // Don't index login pages
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate login metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Sign In - MLCompete',
                description: 'Sign in to access MLCompete platform',
                locale,
                noindex: true,
            }),
        );
    }
}

// ============================================================================
// Settings Page Metadata
// ============================================================================

/**
 * Generate metadata for settings page
 */
export async function generateSettingsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as any);

        const title = messages.settings?.title || 'Settings';
        const description =
            messages.settings?.description ||
            'Manage your account settings, profile, and preferences on MLCompete.';

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['settings', 'account', 'profile', 'preferences'],
            image: getFallbackOgImageUrl(),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/settings', locale),
            noindex: true, // Don't index user settings pages
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate settings metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Settings - MLCompete',
                description: 'Manage your account settings and preferences',
                locale,
                noindex: true,
            }),
        );
    }
}

// ============================================================================
// Privacy Policy Page Metadata
// ============================================================================

/**
 * Generate metadata for privacy policy page
 */
export async function generatePrivacyMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);
        const isRomanian = locale === 'ro';
        const title =
            getNestedValue(messages, 'legal.privacy.metaTitle') ||
            (isRomanian ? 'Politica de confidențialitate' : 'Privacy Policy');
        const description =
            getNestedValue(messages, 'legal.privacy.metaDescription') ||
            (isRomanian
                ? 'Află cum MLCompete colectează, folosește și protejează datele tale personale, care sunt drepturile tale și cum ne poți contacta.'
                : 'Learn how MLCompete collects, uses, and protects personal data, which privacy rights are available to you, and how to contact us.');

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: ['privacy policy', 'data protection', 'GDPR', 'personal data', 'MLCompete'],
            image: generateGenericOgImageUrl(title, description, { kind: 'legal' }),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/privacy', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate privacy metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Privacy Policy - MLCompete',
                description: 'Privacy policy and data protection information',
                locale,
            }),
        );
    }
}

// ============================================================================
// Terms of Service Page Metadata
// ============================================================================

/**
 * Generate metadata for terms of service page
 */
export async function generateTermsMetadata(locale: string): Promise<PageMetadata> {
    try {
        const messages = await getMessages(locale as Locale);
        const isRomanian = locale === 'ro';
        const title =
            getNestedValue(messages, 'legal.terms.metaTitle') ||
            (isRomanian ? 'Termeni și condiții' : 'Terms & Conditions');
        const description =
            getNestedValue(messages, 'legal.terms.metaDescription') ||
            (isRomanian
                ? 'Consultă regulile și condițiile de utilizare a platformei MLCompete, inclusiv responsabilitățile contului și participarea la competiții.'
                : 'Review the rules and conditions for using MLCompete, including account responsibilities, acceptable conduct, competition participation, and platform access.');

        const config: MetadataConfig = {
            title: `${title} - MLCompete`,
            description,
            keywords: [
                'terms of service',
                'terms and conditions',
                'user agreement',
                'legal',
                'MLCompete',
            ],
            image: generateGenericOgImageUrl(title, description, { kind: 'legal' }),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl('/terms', locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate terms metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: 'Terms & Conditions - MLCompete',
                description: 'Terms and conditions for using the platform',
                locale,
            }),
        );
    }
}

// ============================================================================
// Competition Page Metadata
// ============================================================================

/**
 * Get competition status based on dates
 */
function getCompetitionStatus(startTime: string, endTime: string): 'UPCOMING' | 'ACTIVE' | 'ENDED' {
    const now = new Date();
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (now < start) {
        return 'UPCOMING';
    } else if (now > end) {
        return 'ENDED';
    }
    return 'ACTIVE';
}

/**
 * Format date for display in metadata
 */
function formatDateForMetadata(dateString: string, locale: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Generate metadata for competition page with competition details
 * Uses the same locale resolution as the page body (`getCompetitionContent`)
 */
export async function generateCompetitionMetadata(
    competition: Competition,
    locale: string,
): Promise<PageMetadata> {
    try {
        const status = getCompetitionStatus(competition.startTime, competition.endTime);
        const startDate = formatDateForMetadata(competition.startTime, locale);
        const endDate = formatDateForMetadata(competition.endTime, locale);

        // `name` is the Romanian original; other locales fall back to English, then Romanian.
        const content = getCompetitionContent(
            competition as unknown as TranslatableCompetition,
            locale as Locale,
        );
        const competitionName = content.name || competition.name;
        const competitionDescription = content.description || competition.description;

        const title = fitPageTitle(competitionName, ' - MLCompete');

        // Build description with dates and participant count (120-160 chars)
        let description = competitionDescription || '';
        const dateInfo = `${startDate} - ${endDate}`;
        const participantInfo = competition.participantCount
            ? ` | ${competition.participantCount} participants`
            : '';

        // Ensure description fits within SEO limits (120-160 chars)
        const suffix = ` | ${dateInfo}${participantInfo}`;
        const maxDescLength = 160 - suffix.length;

        if (description.length > maxDescLength) {
            description = description.substring(0, maxDescLength - 3) + '...';
        }
        description = description + suffix;

        // Ensure minimum length
        if (description.length < 120) {
            description = `Join ${competitionName} on MLCompete. ${description}`;
        }

        // Generate dynamic OG image with fallback
        let ogImage: string;
        try {
            ogImage = generateCompetitionOgImageUrl(competitionName, status, {
                start: competition.startTime,
                end: competition.endTime,
            });
        } catch (error) {
            console.error('[SEO] Failed to generate competition OG image URL:', error);
            ogImage = getFallbackOgImageUrl();
        }

        const config: MetadataConfig = {
            title,
            description,
            keywords: [
                'machine learning competition',
                'ML challenge',
                competitionName,
                'data science',
                'AI competition',
                status.toLowerCase(),
            ],
            image: ogImage,
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((l) => l !== locale),
            canonicalUrl: getCanonicalUrl(`/competitions/${competition.id}`, locale),
        };

        return generateMetadata(config);
    } catch (error) {
        console.error('[SEO] Failed to generate competition metadata:', error);
        return generateMetadata(
            validateMetadataConfig({
                title: `${competition.name} - MLCompete`,
                description: competition.description || 'Machine learning competition on MLCompete',
                locale,
            }),
        );
    }
}

// ============================================================================
// Institution Page Metadata
// ============================================================================

/**
 * Metadata for the page of a school.
 *
 * @param id the school's id, as it stands in the address
 * @param locale the locale of the address
 */
export async function generateInstitutionMetadata(
    id: string,
    locale: string,
): Promise<PageMetadata> {
    const messages = await getMessages(await getServerLocale());
    const institutionId = Number(id);
    const fallbackTitle = messages.institutions?.title || 'Institutions';

    if (!Number.isInteger(institutionId) || institutionId <= 0) {
        return generateMetadata({
            title: `${fallbackTitle} - MLCompete`,
            description: messages.institutions?.description || 'Browse educational institutions.',
            image: getFallbackOgImageUrl(),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((candidate) => candidate !== locale),
            canonicalUrl: getCanonicalUrl(`/institutions/${id}`, locale),
            noindex: true,
            nofollow: true,
        });
    }

    try {
        const institution = await getInstitutionById(institutionId);
        const countryName = institution.country
            ? getCountryDisplayName(institution.country, locale)
            : '';
        const location =
            institution.country?.code === 'RO'
                ? [institution.county?.name, countryName].filter(Boolean).join(', ')
                : countryName;
        const description =
            institution.description ||
            `${messages.institutions?.description || fallbackTitle}. ${location}.`;

        return generateMetadata({
            title: `${institution.name} - MLCompete`,
            description,
            keywords: [
                institution.name,
                countryName,
                'educational institution',
                'MLCompete',
            ].filter(Boolean),
            image: generateInstitutionOgImageUrl(institution.name, {
                countryCode: institution.country?.code,
                location,
            }),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((candidate) => candidate !== locale),
            canonicalUrl: getCanonicalUrl(`/institutions/${institutionId}`, locale),
        });
    } catch {
        return generateMetadata({
            title: `${fallbackTitle} - MLCompete`,
            description: messages.institutions?.description || 'Browse educational institutions.',
            image: getFallbackOgImageUrl(),
            type: 'website',
            locale,
            alternateLocales: SUPPORTED_LOCALES.filter((candidate) => candidate !== locale),
            canonicalUrl: getCanonicalUrl(`/institutions/${institutionId}`, locale),
            noindex: true,
        });
    }
}
