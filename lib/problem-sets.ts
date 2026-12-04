import { fetchApi } from '@/lib/api';
import type { Problem } from '@/lib/types';

/**
 * Curated problem sets (task T-06). The backend returns only a set's public problems, with
 * the signed-in student's progress through them.
 */

/** Counts over the set's problems; they add up to at most `total`. */
export type ProblemSetProgress = {
    solved: number;
    improvable: number;
    attempted: number;
    total: number;
};

export type ProblemSetSummary = {
    id: number;
    slug: string;
    /** Romanian title. */
    title: string;
    titleEn: string | null;
    description: string | null;
    descriptionEn: string | null;
    progress: ProblemSetProgress;
};

export type ProblemSetDetail = ProblemSetSummary & {
    visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
    /** In the set's order, as catalog entries with stats and the student's status. */
    problems: Problem[];
};

/** Set titles and descriptions exist in Romanian and English; other locales use English. */
export function localizeProblemSet(
    set: Pick<ProblemSetSummary, 'title' | 'titleEn' | 'description' | 'descriptionEn'>,
    locale: string,
): { title: string; description: string | null } {
    if (locale === 'ro') {
        return { title: set.title, description: set.description };
    }
    return {
        title: set.titleEn?.trim() || set.title,
        description: set.descriptionEn?.trim() || set.description,
    };
}

/** The first problem the student has not solved yet, in the set's order. */
export function nextProblemInSet(problems: Problem[]): Problem | null {
    return problems.find((problem) => problem.progressStatus !== 'SOLVED') ?? null;
}

/** Share of the set's problems solved, as a whole percentage. */
export function solvedPercent(progress: ProblemSetProgress): number {
    return progress.total === 0 ? 0 : Math.round((100 * progress.solved) / progress.total);
}

function apiUrl(path: string): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}${path}`;
}

/** Public sets, or null when they could not be loaded. */
export async function fetchProblemSets(locale: string): Promise<ProblemSetSummary[] | null> {
    try {
        const res = await fetchApi(apiUrl('/problem-sets'), {
            headers: { 'accept-language': locale },
        });
        return res.ok ? ((await res.json()) as ProblemSetSummary[]) : null;
    } catch (error) {
        console.error('[ProblemSets] Failed to load problem sets:', error);
        return null;
    }
}

export type ProblemSetResult =
    | { kind: 'found'; set: ProblemSetDetail }
    | { kind: 'not-found' }
    | { kind: 'error' };

export async function fetchProblemSet(slug: string, locale: string): Promise<ProblemSetResult> {
    try {
        const res = await fetchApi(apiUrl(`/problem-sets/${encodeURIComponent(slug)}`), {
            headers: { 'accept-language': locale },
        });
        if (res.status === 404) {
            return { kind: 'not-found' };
        }
        if (!res.ok) {
            return { kind: 'error' };
        }
        return { kind: 'found', set: (await res.json()) as ProblemSetDetail };
    } catch (error) {
        console.error('[ProblemSets] Failed to load problem set:', error);
        return { kind: 'error' };
    }
}
