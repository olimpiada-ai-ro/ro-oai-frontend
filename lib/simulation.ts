import { fetchApi } from '@/lib/api';

/**
 * Virtual participation (task T-07): a student re-runs a finished competition on a
 * personal timer and sees where they would have placed on its final leaderboard.
 */

export type SimulationIneligibility =
    | 'NOT_ENDED'
    | 'RESULTS_NOT_FINAL'
    | 'NOT_PUBLIC'
    | 'LEADERBOARD_HIDDEN'
    | 'UNSUPPORTED_FORMAT'
    | 'TOO_LONG'
    | 'NO_PROBLEMS'
    | 'NO_LEADERBOARD';

export type SimulationProblemScore = {
    problemId: number;
    title: string;
    titleEn: string | null;
    /** Best complete score among the simulation's submissions; null without one. */
    score: number | null;
    submissions: number;
    pending: number;
    /** The problem's submission limit during the original round. */
    submissionLimit: number | null;
    officialTopScore: number | null;
};

export type SimulationResult = {
    rank: number;
    /** Official participants plus the student. */
    rankedAmong: number;
    tiedWith: number;
    betterThanPercent: number;
    topScore: number;
    medianScore: number;
};

export type SimulationAttempt = {
    id: number;
    competitionId: number;
    startedAt: string;
    endsAt: string;
    finishedAt: string | null;
    status: 'RUNNING' | 'FINISHED';
    totalScore: number;
    pendingSubmissions: number;
    problems: SimulationProblemScore[];
    /** Set once the simulation is finished. */
    result: SimulationResult | null;
};

export type SimulationState = {
    competitionId: number;
    eligible: boolean;
    reason: SimulationIneligibility | null;
    durationMinutes: number;
    officialParticipants: number;
    serverTime: string;
    running: SimulationAttempt | null;
    finished: SimulationAttempt[];
    runningElsewhereCompetitionId: number | null;
};

function simulationUrl(competitionId: number, suffix = ''): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}/competitions/${competitionId}/virtual${suffix}`;
}

/** The simulation state of a competition, or null when it could not be loaded. */
export async function fetchSimulationState(competitionId: number): Promise<SimulationState | null> {
    try {
        const res = await fetchApi(simulationUrl(competitionId));
        return res.ok ? ((await res.json()) as SimulationState) : null;
    } catch (error) {
        console.error('[Simulation] Failed to load the simulation state:', error);
        return null;
    }
}

export async function startSimulation(competitionId: number): Promise<SimulationAttempt> {
    const res = await fetchApi(simulationUrl(competitionId), { method: 'POST' });
    if (!res.ok) {
        throw new Error(`Starting the simulation failed with status ${res.status}`);
    }
    return (await res.json()) as SimulationAttempt;
}

export async function finishSimulation(
    competitionId: number,
    attemptId: number,
): Promise<SimulationAttempt> {
    const res = await fetchApi(simulationUrl(competitionId, `/${attemptId}/finish`), {
        method: 'POST',
    });
    if (!res.ok) {
        throw new Error(`Finishing the simulation failed with status ${res.status}`);
    }
    return (await res.json()) as SimulationAttempt;
}

/**
 * Milliseconds left on a running simulation. `serverOffsetMs` is the server clock minus
 * the browser clock, so a wrong computer clock does not move the deadline.
 */
export function remainingMs(endsAt: string, nowMs: number, serverOffsetMs: number): number {
    return Math.max(0, Date.parse(endsAt) - (nowMs + serverOffsetMs));
}

/** A countdown such as 2:05:09 or 4:59. */
export function formatCountdown(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (value: number) => String(value).padStart(2, '0');
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** Whether a competition should show the simulation card at all. */
export function showsSimulationCard(state: SimulationState | null): state is SimulationState {
    if (!state) return false;
    return state.eligible || state.reason === 'RESULTS_NOT_FINAL' || state.running !== null;
}
