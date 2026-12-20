/**
 * The three ways into the platform (tasks T-01 and T-05). The home page shows them as entry
 * paths, and onboarding ends by asking the student to pick one; the choice is saved on the
 * profile.
 */
export type PracticeLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export const PRACTICE_LEVELS: PracticeLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

/** "Primii pași în Python", the first course of the AI Academy. */
export const ACADEMY_PYTHON_URL = 'https://ai-academia.ro/ro/cursuri/python-start';
/** The curated set of the ONIA 2026 local stage, grades 9–10 and 11–12 (task T-06). */
export const ONIA_LOCAL_STAGE_SET_SLUG = 'onia-2026-etapa-locala';
/** "IOAI 2026 — Arena Avansată de Antrenament". */
export const ADVANCED_ARENA_COMPETITION_ID = 28;
/** The official ONIA syllabus, for theory. */
export const SYLLABUS_PATH = '/roadmap/programa';

export type PracticePathLinkKind =
    | 'firstProblem'
    | 'easyProblems'
    | 'academyPython'
    | 'oniaLocalSet'
    | 'learningPlan'
    | 'advancedArena'
    | 'syllabus';

export type PracticePathLink = {
    kind: PracticePathLinkKind;
    href: string;
    external: boolean;
};

export type PracticePath = {
    level: PracticeLevel;
    primary: PracticePathLink;
    secondary: PracticePathLink;
};

/** Parses the server-only FIRST_PROBLEM_ID setting: the published Problem 0 (T-02). */
export function parseFirstProblemId(value: string | null | undefined): number | null {
    const trimmed = value?.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) return null;
    const id = Number(trimmed);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function getPracticePaths(firstProblemId: number | null, locale = 'ro'): PracticePath[] {
    const oniaLocalSet = `/problem-sets/${ONIA_LOCAL_STAGE_SET_SLUG}`;

    return [
        {
            level: 'BEGINNER',
            primary: firstProblemId
                ? { kind: 'firstProblem', href: `/problems/${firstProblemId}`, external: false }
                : { kind: 'easyProblems', href: '/problems?difficulty=Easy', external: false },
            secondary: {
                kind: 'academyPython',
                href:
                    locale === 'ro'
                        ? ACADEMY_PYTHON_URL
                        : 'https://ai-academia.ro/en/courses/python-start',
                external: true,
            },
        },
        {
            level: 'INTERMEDIATE',
            primary: { kind: 'oniaLocalSet', href: oniaLocalSet, external: false },
            secondary: { kind: 'learningPlan', href: '/roadmap', external: false },
        },
        {
            level: 'ADVANCED',
            primary: {
                kind: 'advancedArena',
                href: `/competitions/${ADVANCED_ARENA_COMPETITION_ID}`,
                external: false,
            },
            secondary: { kind: 'syllabus', href: SYLLABUS_PATH, external: false },
        },
    ];
}

/**
 * Saves the chosen path on the profile. Best effort: the student is already on their way.
 */
export async function savePracticeLevel(
    level: PracticeLevel,
    request: (url: string, init: RequestInit) => Promise<Response>,
): Promise<boolean> {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
    if (!apiBaseUrl) return false;
    try {
        const response = await request(`${apiBaseUrl}/profile/practice-level`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ practiceLevel: level }),
        });
        return response.ok;
    } catch {
        return false;
    }
}
