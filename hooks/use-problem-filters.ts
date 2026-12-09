'use client';

import { useCallback, useMemo, useTransition } from 'react';
import { trackEventLater } from '@/lib/analytics/later';
import { describeProblemFilterChange } from '@/lib/analytics/problem-filter-events';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
    parseProblemSort,
    parseProblemSources,
    parseProblemStatusFilter,
} from '@/lib/problem-catalog';
import { parseSkillTags, skillTagSlug, type SkillTag } from '@/lib/skill-tags';
import type {
    Difficulty,
    ProblemFilters,
    ProblemFilterType,
    ProblemSort,
    ProblemSource,
    ProblemStatusFilter,
} from '@/lib/types';

// Re-export types for backward compatibility
export type { Difficulty, ProblemFilters, ProblemStatusFilter } from '@/lib/types';

/**
 * Return type for the useProblemFilters hook
 */
export type UseProblemFiltersReturn = {
    filters: ProblemFilters;
    /** The order chosen in the URL; null leaves it to the backend's default. */
    sort: ProblemSort | null;
    setSearch: (search: string) => void;
    toggleDifficulty: (difficulty: Difficulty) => void;
    toggleCategory: (categoryId: number) => void;
    toggleCompetition: (competitionId: number) => void;
    toggleSource: (source: ProblemSource) => void;
    toggleTag: (tag: SkillTag) => void;
    setStatus: (status: ProblemStatusFilter) => void;
    setSort: (sort: ProblemSort | null) => void;
    setDifficulties: (difficulties: Difficulty[]) => void;
    setCategoryIds: (categoryIds: number[]) => void;
    setCompetitionIds: (competitionIds: number[]) => void;
    clearFilters: () => void;
    removeFilter: (type: ProblemFilterType, value?: string | number) => void;
    hasActiveFilters: boolean;
    activeFilterCount: number;
    isPending: boolean;
};

/**
 * Default empty filter state
 */
export const DEFAULT_FILTERS: ProblemFilters = {
    search: '',
    difficulty: [],
    categoryIds: [],
    competitionIds: [],
    sources: [],
    tags: [],
    status: null,
};

/**
 * Hook for managing problem filter state with URL synchronization.
 *
 * Features:
 * - Manages filter state (search, difficulty[], categoryIds[], competitionIds[], sources[], tags[],
 *   status)
 *   and the catalog order (sort)
 * - Provides setters for each filter type
 * - Implements clearFilters and removeFilter functions; neither changes the chosen order
 * - Syncs state with URL query parameters for shareable links
 *
 * @returns Filter state and manipulation functions
 */
export function useProblemFilters(): UseProblemFiltersReturn {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    // Parse filters from URL query parameters
    const filters = useMemo<ProblemFilters>(() => {
        const search = searchParams.get('search') || '';

        // Parse difficulty array from URL
        const difficultyParam = searchParams.getAll('difficulty');
        const difficulty = difficultyParam.filter(
            (d): d is Difficulty => d === 'Easy' || d === 'Medium' || d === 'Hard',
        );

        // Parse categoryIds array from URL
        const categoryIdsParam = searchParams.getAll('categoryIds');
        const categoryIds = categoryIdsParam
            .map((id) => parseInt(id, 10))
            .filter((id) => !isNaN(id) && id > 0);

        // Parse competitionIds array from URL
        const competitionIdsParam = searchParams.getAll('competitionIds');
        const competitionIds = competitionIdsParam
            .map((id) => parseInt(id, 10))
            .filter((id) => !isNaN(id) && id > 0);

        const sources = parseProblemSources(searchParams.getAll('source'));
        const tags = parseSkillTags(searchParams.getAll('tag'));
        const status = parseProblemStatusFilter(searchParams.get('status'));

        return { search, difficulty, categoryIds, competitionIds, sources, tags, status };
    }, [searchParams]);

    const sort = useMemo(() => parseProblemSort(searchParams.get('sort')), [searchParams]);

    // Update URL with new filter state and order
    const updateUrl = useCallback(
        (newFilters: ProblemFilters, newSort: ProblemSort | null = sort) => {
            const params = new URLSearchParams();

            // Add search parameter if not empty
            if (newFilters.search.trim()) {
                params.set('search', newFilters.search.trim());
            }

            // Add difficulty parameters
            newFilters.difficulty.forEach((d) => {
                params.append('difficulty', d);
            });

            // Add categoryIds parameters
            newFilters.categoryIds.forEach((id) => {
                params.append('categoryIds', id.toString());
            });

            // Add competitionIds parameters
            newFilters.competitionIds.forEach((id) => {
                params.append('competitionIds', id.toString());
            });

            newFilters.sources.forEach((source) => {
                params.append('source', source);
            });

            newFilters.tags.forEach((tag) => {
                params.append('tag', skillTagSlug(tag));
            });

            if (newFilters.status) {
                params.set('status', newFilters.status);
            }

            if (newSort) {
                params.set('sort', newSort);
            }

            // Reset to page 0 when filters change
            // (don't include page param, let it default to 0)

            const queryString = params.toString();
            const newUrl = queryString ? `${pathname}?${queryString}` : pathname;

            // Which filters people reach for says what they are looking for.
            const snapshot = (state: ProblemFilters, order: ProblemSort | null) => ({
                ...state,
                tags: state.tags.map(skillTagSlug),
                sort: order,
            });
            for (const event of describeProblemFilterChange(
                snapshot(filters, sort),
                snapshot(newFilters, newSort),
            )) {
                void trackEventLater(event);
            }

            startTransition(() => {
                router.replace(newUrl, { scroll: false });
            });
        },
        [pathname, router, sort, filters],
    );

    // Set search term
    const setSearch = useCallback(
        (search: string) => {
            updateUrl({ ...filters, search });
        },
        [filters, updateUrl],
    );

    // Toggle a difficulty filter on/off
    const toggleDifficulty = useCallback(
        (difficulty: Difficulty) => {
            const newDifficulty = filters.difficulty.includes(difficulty)
                ? filters.difficulty.filter((d) => d !== difficulty)
                : [...filters.difficulty, difficulty];
            updateUrl({ ...filters, difficulty: newDifficulty });
        },
        [filters, updateUrl],
    );

    // Toggle a category filter on/off
    const toggleCategory = useCallback(
        (categoryId: number) => {
            const newCategoryIds = filters.categoryIds.includes(categoryId)
                ? filters.categoryIds.filter((id) => id !== categoryId)
                : [...filters.categoryIds, categoryId];
            updateUrl({ ...filters, categoryIds: newCategoryIds });
        },
        [filters, updateUrl],
    );

    // Toggle a competition filter on/off
    const toggleCompetition = useCallback(
        (competitionId: number) => {
            const newCompetitionIds = filters.competitionIds.includes(competitionId)
                ? filters.competitionIds.filter((id) => id !== competitionId)
                : [...filters.competitionIds, competitionId];
            updateUrl({ ...filters, competitionIds: newCompetitionIds });
        },
        [filters, updateUrl],
    );

    // Toggle a source filter on/off
    const toggleSource = useCallback(
        (source: ProblemSource) => {
            const newSources = filters.sources.includes(source)
                ? filters.sources.filter((s) => s !== source)
                : [...filters.sources, source];
            updateUrl({ ...filters, sources: newSources });
        },
        [filters, updateUrl],
    );

    // Toggle a skill tag on/off (task T-28); the URL keeps them in the taxonomy's order
    const toggleTag = useCallback(
        (tag: SkillTag) => {
            const chosen = filters.tags.includes(tag)
                ? filters.tags.filter((t) => t !== tag)
                : [...filters.tags, tag];
            updateUrl({ ...filters, tags: parseSkillTags(chosen) });
        },
        [filters, updateUrl],
    );

    // Set the status filter
    const setStatus = useCallback(
        (status: ProblemStatusFilter) => {
            updateUrl({ ...filters, status });
        },
        [filters, updateUrl],
    );

    // Set the order; filters stay as they are
    const setSort = useCallback(
        (newSort: ProblemSort | null) => {
            updateUrl(filters, newSort);
        },
        [filters, updateUrl],
    );

    // Set all difficulties at once
    const setDifficulties = useCallback(
        (difficulties: Difficulty[]) => {
            updateUrl({ ...filters, difficulty: difficulties });
        },
        [filters, updateUrl],
    );

    // Set all category IDs at once
    const setCategoryIds = useCallback(
        (categoryIds: number[]) => {
            updateUrl({ ...filters, categoryIds });
        },
        [filters, updateUrl],
    );

    // Set all competition IDs at once
    const setCompetitionIds = useCallback(
        (competitionIds: number[]) => {
            updateUrl({ ...filters, competitionIds });
        },
        [filters, updateUrl],
    );

    // Clear all filters
    const clearFilters = useCallback(() => {
        updateUrl(DEFAULT_FILTERS);
    }, [updateUrl]);

    // Remove a specific filter
    const removeFilter = useCallback(
        (type: ProblemFilterType, value?: string | number) => {
            switch (type) {
                case 'search':
                    updateUrl({ ...filters, search: '' });
                    break;
                case 'difficulty':
                    if (typeof value === 'string') {
                        const newDifficulty = filters.difficulty.filter((d) => d !== value);
                        updateUrl({ ...filters, difficulty: newDifficulty });
                    }
                    break;
                case 'category':
                    if (typeof value === 'number') {
                        const newCategoryIds = filters.categoryIds.filter((id) => id !== value);
                        updateUrl({ ...filters, categoryIds: newCategoryIds });
                    }
                    break;
                case 'competition':
                    if (typeof value === 'number') {
                        const newCompetitionIds = filters.competitionIds.filter(
                            (id) => id !== value,
                        );
                        updateUrl({ ...filters, competitionIds: newCompetitionIds });
                    }
                    break;
                case 'source':
                    if (typeof value === 'string') {
                        updateUrl({
                            ...filters,
                            sources: filters.sources.filter((source) => source !== value),
                        });
                    }
                    break;
                case 'tag':
                    if (typeof value === 'string') {
                        updateUrl({
                            ...filters,
                            tags: filters.tags.filter((tag) => tag !== value),
                        });
                    }
                    break;
                case 'status':
                    updateUrl({ ...filters, status: null });
                    break;
            }
        },
        [filters, updateUrl],
    );

    // Check if any filters are active
    const hasActiveFilters = useMemo(
        () =>
            filters.search.trim() !== '' ||
            filters.difficulty.length > 0 ||
            filters.categoryIds.length > 0 ||
            filters.competitionIds.length > 0 ||
            filters.sources.length > 0 ||
            filters.tags.length > 0 ||
            filters.status !== null,
        [filters],
    );

    // Count active filters
    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (filters.search.trim()) count += 1;
        count += filters.difficulty.length;
        count += filters.categoryIds.length;
        count += filters.competitionIds.length;
        count += filters.sources.length;
        count += filters.tags.length;
        if (filters.status) count += 1;
        return count;
    }, [filters]);

    return {
        filters,
        sort,
        setSearch,
        toggleDifficulty,
        toggleCategory,
        toggleCompetition,
        toggleSource,
        toggleTag,
        setStatus,
        setSort,
        setDifficulties,
        setCategoryIds,
        setCompetitionIds,
        clearFilters,
        removeFilter,
        hasActiveFilters,
        activeFilterCount,
        isPending,
    };
}
