import { fetchApi } from '@/lib/api';
import { ACADEMY_CATALOG_SUMMARY_URL, ACADEMY_SITE_URL } from '@/lib/sister-sites';

/**
 * A student's Academia AI progress on their own MLCompete profile (task T-22). The
 * backend says which lessons they finished; the Academy's public catalog summary gives
 * the titles. It is shown to the student alone and stays apart from XP and rankings.
 */

/** `GET /me/academy`, mirroring `AcademyDtos.Progress`. */
export type AcademyProgress = {
    /** False when MLCompete cannot read the Academy's progress. */
    available: boolean;
    lessonsCompleted: number;
    lastCompletedAt: string | null;
    courses: { courseId: string; lessonIds: string[]; lastCompletedAt: string | null }[];
};

/** `https://ai-academia.ro/catalog-summary.json`. */
export type AcademyCatalogSummary = {
    courses: {
        id: string;
        title: string;
        level?: string;
        url: string;
        lessons: { id: string; title: string }[];
    }[];
};

export type AcademyCourseProgress = {
    id: string;
    title: string;
    level: string | null;
    url: string;
    done: number;
    total: number;
    finished: boolean;
    lastCompletedAt: string | null;
};

export type AcademyProgressView = {
    available: boolean;
    lessonsCompleted: number;
    lastCompletedAt: string | null;
    /** Null when the Academy's catalog could not be read: only the totals are shown. */
    courses: AcademyCourseProgress[] | null;
    coursesFinished: number;
};

/** Only links into the Academy itself are followed. */
function academyUrl(url: unknown): string {
    return typeof url === 'string' && url.startsWith(ACADEMY_SITE_URL) ? url : ACADEMY_SITE_URL;
}

function isCatalogSummary(value: unknown): value is AcademyCatalogSummary {
    if (!value || typeof value !== 'object') return false;
    const courses = (value as { courses?: unknown }).courses;
    return (
        Array.isArray(courses) &&
        courses.every(
            (course) =>
                course &&
                typeof course === 'object' &&
                typeof (course as { id?: unknown }).id === 'string' &&
                typeof (course as { title?: unknown }).title === 'string' &&
                Array.isArray((course as { lessons?: unknown }).lessons),
        )
    );
}

/**
 * The student's lessons matched to the catalog by course and lesson id together: lesson
 * ids are unique only inside a course. Courses and lessons the catalog no longer has are
 * left out of the list.
 */
export function combineAcademyProgress(
    progress: AcademyProgress,
    catalog: AcademyCatalogSummary | null,
): AcademyProgressView {
    const base = {
        available: progress.available,
        lessonsCompleted: progress.lessonsCompleted,
        lastCompletedAt: progress.lastCompletedAt,
    };
    if (!catalog) return { ...base, courses: null, coursesFinished: 0 };

    const courses: AcademyCourseProgress[] = [];
    for (const entry of progress.courses) {
        const course = catalog.courses.find((candidate) => candidate.id === entry.courseId);
        if (!course) continue;
        const lessonIds = new Set(course.lessons.map((lesson) => lesson.id));
        const done = new Set(entry.lessonIds.filter((id) => lessonIds.has(id))).size;
        if (done === 0) continue;
        courses.push({
            id: course.id,
            title: course.title,
            level: typeof course.level === 'string' ? course.level : null,
            url: academyUrl(course.url),
            done,
            total: lessonIds.size,
            finished: done >= lessonIds.size,
            lastCompletedAt: entry.lastCompletedAt,
        });
    }
    return {
        ...base,
        courses,
        coursesFinished: courses.filter((course) => course.finished).length,
    };
}

async function fetchCatalogSummary(): Promise<AcademyCatalogSummary | null> {
    try {
        // Server-side only. The override lets a deployment read the summary over an
        // internal address; course links still have to lead into the public Academy.
        const res = await fetch(
            process.env.ACADEMY_CATALOG_SUMMARY_URL || ACADEMY_CATALOG_SUMMARY_URL,
            {
                headers: { accept: 'application/json' },
                next: { revalidate: 3600 },
                signal: AbortSignal.timeout(3000),
            },
        );
        if (!res.ok) return null;
        const body: unknown = await res.json();
        return isCatalogSummary(body) ? body : null;
    } catch (error) {
        console.warn('[Academy] The catalog summary could not be read:', error);
        return null;
    }
}

/**
 * The signed-in student's Academy progress, for a server component. Null when the
 * backend does not answer; the profile then leaves the section out.
 */
export async function loadAcademyProgress(): Promise<AcademyProgressView | null> {
    let progress: AcademyProgress;
    try {
        const res = await fetchApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/me/academy`);
        if (!res.ok) return null;
        progress = (await res.json()) as AcademyProgress;
    } catch (error) {
        console.error('[Academy] Failed to load the Academy progress:', error);
        return null;
    }
    const catalog =
        progress.available && progress.courses.length > 0 ? await fetchCatalogSummary() : null;
    return combineAcademyProgress(progress, catalog);
}
