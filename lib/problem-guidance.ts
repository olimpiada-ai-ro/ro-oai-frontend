import { fetchApi } from '@/lib/api';
import { SOLVED_SCORE } from '@/lib/problem-catalog';
import type { EditorialResponse, Locale, Problem } from '@/lib/types';

/**
 * Help on a problem page (tasks T-18 and T-19): progressive hints, the editorial and the
 * problem to try next. Mirrors `ProblemGuidanceDtos` in the backend.
 */

/** Why hints or the editorial are closed. */
export type GuidanceLock = 'SIGN_IN' | 'ROUND_RUNNING' | 'SIMULATION_RUNNING' | 'ATTEMPT_FIRST';

export type ProblemHint = {
    position: number;
    html: string;
    htmlEn: string | null;
};

export type ProblemHints = {
    total: number;
    revealed: number;
    lock: GuidanceLock | null;
    hints: ProblemHint[];
};

export type ProblemEditorialState = {
    hasOfficial: boolean;
    communityCount: number;
    lock: GuidanceLock | null;
    official: EditorialResponse | null;
};

export type NextProblemReason = 'SAME_TAG_HARDER' | 'PATH' | 'RECOMMENDED';

export type NextProblem = {
    reason: NextProblemReason;
    problem: Problem;
    pathModuleSlug: string | null;
    pathModuleTitle: string | null;
    pathModuleTitleEn: string | null;
};

const apiBase = () => process.env.NEXT_PUBLIC_API_BASE_URL;

async function getJson<T>(path: string): Promise<T | null> {
    try {
        const response = await fetchApi(`${apiBase()}${path}`);
        return response.status === 200 ? ((await response.json()) as T) : null;
    } catch (error) {
        console.error(`[Problem guidance] ${path} failed:`, error);
        return null;
    }
}

/** The problem's hints for the caller; null when they cannot be loaded. */
export function fetchProblemHints(problemId: number | string): Promise<ProblemHints | null> {
    return getJson<ProblemHints>(`/problems/${encodeURIComponent(problemId)}/hints`);
}

/** What the editorial offers the caller; null when it cannot be loaded. */
export function fetchProblemEditorial(
    problemId: number | string,
): Promise<ProblemEditorialState | null> {
    return getJson<ProblemEditorialState>(`/problems/${encodeURIComponent(problemId)}/editorial`);
}

/** The problem to try next; null when every other problem is solved or on failure. */
export function fetchNextProblem(problemId: number | string): Promise<NextProblem | null> {
    return getJson<NextProblem>(`/problems/${encodeURIComponent(problemId)}/next`);
}

/**
 * Opens hints up to `count`. Asking again for the same count opens nothing more, so a
 * double click is harmless.
 */
export async function revealHints(problemId: number, count: number): Promise<ProblemHints> {
    const response = await fetchApi(`${apiBase()}/problems/${problemId}/hints/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count }),
    });
    if (!response.ok) {
        throw new Error(`Opening a hint failed with ${response.status}`);
    }
    return (await response.json()) as ProblemHints;
}

/** The hint in the page's language: Romanian pages show the Romanian hint. */
export function hintHtml(hint: ProblemHint, locale: Locale | string): string {
    return locale === 'ro' ? hint.html : (hint.htmlEn ?? hint.html);
}

/** Whether a score means the problem is solved (task T-08: the full 100 points). */
export function isSolvingScore(score: number | null | undefined): boolean {
    return typeof score === 'number' && score >= SOLVED_SCORE;
}

/** Whether the editorial block has anything to show or announce. */
export function hasEditorialContent(state: ProblemEditorialState | null): boolean {
    return !!state && (state.hasOfficial || state.communityCount > 0);
}
