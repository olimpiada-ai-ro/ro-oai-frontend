import { fetchApi } from '@/lib/api';
import type { Problem } from '@/lib/types';

/**
 * The interactive ONIA Path (task T-10). Mirrors `PathDtos` in the backend: modules of
 * Academy lessons, platform problems and a checkpoint simulation, with the signed-in
 * student's progress and their place in relative weeks.
 */

export type PathModuleStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';

export type PathProgress = { done: number; total: number };

export type PathEnrollment = {
    startWeek: number;
    startedAt: string;
    currentWeek: number;
};

export type PathModuleSummary = {
    slug: string;
    position: number;
    title: string;
    titleEn: string | null;
    summary: string | null;
    summaryEn: string | null;
    weekFrom: number;
    weekTo: number;
    progress: PathProgress;
    status: PathModuleStatus;
    /** The module the student continues with. */
    current: boolean;
    /** The module the student's current week falls in. */
    scheduled: boolean;
};

export type PathNextStep = {
    moduleSlug: string;
    moduleTitle: string;
    moduleTitleEn: string | null;
    kind: 'LESSON' | 'PROBLEM' | 'CHECKPOINT';
    title: string | null;
    titleEn: string | null;
    url: string | null;
    problemId: number | null;
    competitionId: number | null;
};

export type PathOverview = {
    totalWeeks: number;
    enrollment: PathEnrollment | null;
    modules: PathModuleSummary[];
    next: PathNextStep | null;
};

export type PathLesson = {
    id: number;
    title: string;
    titleEn: string | null;
    courseId: string;
    lessonId: string;
    url: string;
    done: boolean;
};

export type PathProblemStep = {
    id: number;
    title: string | null;
    titleEn: string | null;
    targetScore: number | null;
    done: boolean;
    problem: Problem;
};

export type PathReading = {
    id: number;
    title: string;
    titleEn: string | null;
    librarySlug: string | null;
    url: string | null;
};

export type PathCheckpointRound = {
    competitionId: number;
    name: string;
    nameEn: string | null;
    durationMinutes: number;
    done: boolean;
};

export type PathModuleDetail = PathModuleSummary & {
    lessons: PathLesson[];
    problems: PathProblemStep[];
    readings: PathReading[];
    checkpoint: { done: boolean; rounds: PathCheckpointRound[] } | null;
    previousSlug: string | null;
    nextSlug: string | null;
    enrollment: PathEnrollment | null;
};

export type PathModuleResult =
    | { kind: 'found'; module: PathModuleDetail }
    | { kind: 'not-found' }
    | { kind: 'error' };

const MODULE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function apiUrl(path: string): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}${path}`;
}

export function isPathModuleSlug(slug: string): boolean {
    return MODULE_SLUG.test(slug);
}

/** The Path with the caller's progress, or null when it could not be loaded. */
export async function fetchPath(): Promise<PathOverview | null> {
    try {
        const res = await fetchApi(apiUrl('/path'));
        return res.ok ? ((await res.json()) as PathOverview) : null;
    } catch (error) {
        console.error('[Path] Failed to load the ONIA Path:', error);
        return null;
    }
}

export async function fetchPathModule(slug: string): Promise<PathModuleResult> {
    try {
        const res = await fetchApi(apiUrl(`/path/modules/${encodeURIComponent(slug)}`));
        if (res.status === 404) return { kind: 'not-found' };
        if (!res.ok) return { kind: 'error' };
        return { kind: 'found', module: (await res.json()) as PathModuleDetail };
    } catch (error) {
        console.error('[Path] Failed to load a module:', error);
        return { kind: 'error' };
    }
}

/** Starts the Path at a week, or moves the start there. */
export async function enrollInPath(startWeek: number): Promise<PathEnrollment> {
    const res = await fetchApi(apiUrl('/path/enrollment'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startWeek }),
    });
    if (!res.ok) {
        throw new Error(`Starting the Path failed with ${res.status}`);
    }
    return (await res.json()) as PathEnrollment;
}

/** Module titles and summaries exist in Romanian and English; other locales use English. */
export function localizePath<
    T extends {
        title: string;
        titleEn: string | null;
        summary?: string | null;
        summaryEn?: string | null;
    },
>(item: T, locale: string): { title: string; summary: string | null } {
    if (locale === 'ro') {
        return { title: item.title, summary: item.summary ?? null };
    }
    return {
        title: item.titleEn?.trim() || item.title,
        summary: item.summaryEn?.trim() || item.summary || null,
    };
}

/** A step's own title in the page's language, or null when it has none. */
export function localizedTitle(
    item: { title: string | null; titleEn: string | null },
    locale: string,
): string | null {
    return locale === 'ro' ? item.title : item.titleEn?.trim() || item.title;
}

/**
 * Where a student can start: the first week of each module, so "I already know Python"
 * skips the modules before.
 */
export function startOptions(
    modules: Pick<PathModuleSummary, 'slug' | 'position' | 'title' | 'titleEn' | 'weekFrom'>[],
): { week: number; slug: string; position: number; title: string; titleEn: string | null }[] {
    const seen = new Set<number>();
    return modules
        .filter((module) => {
            if (seen.has(module.weekFrom)) return false;
            seen.add(module.weekFrom);
            return true;
        })
        .map((module) => ({
            week: module.weekFrom,
            slug: module.slug,
            position: module.position,
            title: module.title,
            titleEn: module.titleEn,
        }));
}

/** Done steps as a whole percentage. */
export function progressPercent(progress: PathProgress): number {
    return progress.total === 0 ? 0 : Math.round((100 * progress.done) / progress.total);
}

/** Where a next step leads: the Academy lesson, the problem or the module's checkpoint. */
export function nextStepHref(step: PathNextStep): { href: string; external: boolean } {
    if (step.kind === 'LESSON' && step.url) {
        return { href: step.url, external: true };
    }
    if (step.kind === 'PROBLEM' && step.problemId !== null) {
        return { href: `/problems/${step.problemId}`, external: false };
    }
    return { href: `/roadmap/modules/${step.moduleSlug}#checkpoint`, external: false };
}
