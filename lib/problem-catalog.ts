import {
    PROBLEM_SORTS,
    PROBLEM_SOURCES,
    PROBLEM_STATUS_FILTERS,
    type ProblemSort,
    type ProblemSource,
    type ProblemStatusFilter,
} from '@/lib/types';

/**
 * Full points on a problem. A problem counts as solved once the best score reaches them;
 * mirrors `ProblemProgressStatus.SOLVED_SCORE` in the backend.
 */
export const SOLVED_SCORE = 100;

/** Response header in which the backend names the catalog order it used. */
export const PROBLEM_SORT_HEADER = 'x-problem-sort';

export function parseProblemStatusFilter(value: string | null | undefined): ProblemStatusFilter {
    return PROBLEM_STATUS_FILTERS.find((status) => status === value) ?? null;
}

/** Known sources in display order, without duplicates; unknown values are dropped. */
export function parseProblemSources(values: readonly string[]): ProblemSource[] {
    return PROBLEM_SOURCES.filter((source) => values.includes(source));
}

export function parseProblemSort(value: string | null | undefined): ProblemSort | null {
    return PROBLEM_SORTS.find((sort) => sort === value) ?? null;
}

/**
 * A typical solve time as whole hours and minutes, rounded to 5 minutes above an hour
 * so that it does not look more precise than a median is.
 */
export function splitTypicalMinutes(minutes: number): { hours: number; minutes: number } {
    const total = Math.max(1, Math.round(minutes));
    if (total < 60) {
        return { hours: 0, minutes: total };
    }
    const rounded = Math.round(total / 5) * 5;
    return { hours: Math.floor(rounded / 60), minutes: rounded % 60 };
}
