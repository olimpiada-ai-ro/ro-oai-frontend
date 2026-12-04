import { fetchApi } from '@/lib/api';
import type { PathEnrollment, PathModuleSummary, PathNextStep } from '@/lib/onia-path';
import type { NextProblem } from '@/lib/problem-guidance';
import type { Problem } from '@/lib/types';

/** The "Astăzi" panel of a signed-in student (task T-27). Mirrors `TodayDtos`. */

export type TodayLastProblem = {
    /** A catalog entry; its `lastAttemptedScore` is the student's best score. */
    problem: Problem;
    lastScore: number | null;
    lastStatus: 'PROCESSING' | 'EVALUATED' | 'ERROR';
    lastSubmittedAt: string;
};

export type TodayStreak = {
    current: number;
    longest: number;
    activeToday: boolean;
    /** Alive, but nothing counted today: it ends tonight without a submission. */
    atRisk: boolean;
    lastActivityDate: string | null;
    /**
     * DAILY counts days; WEEKLY counts Monday-to-Sunday weeks (task T-20), and then
     * `activeToday` means this week and `atRisk` means nothing counted this week yet.
     */
    mode?: 'DAILY' | 'WEEKLY';
};

export type TodayPath = {
    enrollment: PathEnrollment;
    totalWeeks: number;
    scheduled: PathModuleSummary | null;
    next: PathNextStep | null;
};

export type Today = {
    lastProblem: TodayLastProblem | null;
    nextProblem: NextProblem | null;
    path: TodayPath | null;
    streak: TodayStreak;
};

/** The signed-in student's day, or null when it cannot be loaded. */
export async function fetchToday(): Promise<Today | null> {
    try {
        const res = await fetchApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/me/today`);
        return res.ok ? ((await res.json()) as Today) : null;
    } catch (error) {
        console.error('[Today] Failed to load the Astăzi panel:', error);
        return null;
    }
}
