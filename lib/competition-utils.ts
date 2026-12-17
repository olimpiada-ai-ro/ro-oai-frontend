import type { CompetitionType, CompetitionUserListResponse } from './types';

/**
 * Competition status derived from timestamps
 */
export type CompetitionStatus = 'future' | 'in_progress' | 'finished';

/**
 * Casual competitions reveal complete evaluator scores throughout the event.
 * Missing or unknown values intentionally retain the classic, score-hidden behavior.
 */
export function hasLiveFinalScores(competitionType: CompetitionType | null | undefined): boolean {
    return competitionType === 'CASUAL';
}

/**
 * Determines the status of a competition based on current time
 * @param startTime - ISO string of competition start time
 * @param endTime - ISO string of competition end time
 * @param now - Current date (optional, defaults to new Date())
 * @returns The competition status
 */
export function getCompetitionStatus(
    startTime: string,
    endTime: string,
    now: Date = new Date(),
): CompetitionStatus {
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (now < start) return 'future';
    if (now > end) return 'finished';
    return 'in_progress';
}

/**
 * Competition type alias for sorting (highlighted is now part of CompetitionUserListResponse)
 * Kept for backwards compatibility with existing code
 */
export type CompetitionWithHighlight = CompetitionUserListResponse;

function toTime(value: string): number {
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : 0;
}

function compareFlag(a: boolean | null | undefined, b: boolean | null | undefined): number {
    const first = a ?? false;
    const second = b ?? false;
    return first === second ? 0 : first ? -1 : 1;
}

/**
 * Order among competitions that run at the same moment. The one that closes first
 * leads, because it is the one a student can miss: this week's round comes before an
 * arena that stays open for months. On equal ends, the caller's own competition comes
 * first, then one the administrators highlighted, then the newer one.
 */
export function compareRunningCompetitions<T extends CompetitionWithHighlight>(a: T, b: T): number {
    return (
        toTime(a.endTime) - toTime(b.endTime) ||
        compareFlag(a.joined, b.joined) ||
        compareFlag(a.highlighted, b.highlighted) ||
        toTime(b.startTime) - toTime(a.startTime) ||
        a.id - b.id
    );
}

const STATUS_ORDER: Record<CompetitionStatus, number> = {
    in_progress: 0,
    future: 1,
    finished: 2,
};

/**
 * Sorts competitions by what a student can do with them now:
 * 1. First: the competitions in progress, the one that closes first leading
 *    (see {@link compareRunningCompetitions}).
 * 2. Second: the upcoming ones, the nearest start first.
 * 3. Third: the finished ones, the most recent start first.
 *
 * The highlighted flag no longer reorders states: a competition that runs now is never
 * listed under one that has not started. It only breaks ties inside a state, and keeps
 * its own mark on the card.
 *
 * @param competitions - Array of competitions to sort
 * @param now - Current date (optional, defaults to new Date())
 * @returns Sorted array of competitions (new array, does not mutate input)
 */
export function sortCompetitions<T extends CompetitionWithHighlight>(
    competitions: T[],
    now: Date = new Date(),
): T[] {
    // Create a copy to avoid mutating the original array
    return [...competitions].sort((a, b) => {
        const aStatus = getCompetitionStatus(a.startTime, a.endTime, now);
        const bStatus = getCompetitionStatus(b.startTime, b.endTime, now);

        if (aStatus !== bStatus) {
            return STATUS_ORDER[aStatus] - STATUS_ORDER[bStatus];
        }

        if (aStatus === 'in_progress') {
            return compareRunningCompetitions(a, b);
        }

        if (aStatus === 'future') {
            return (
                toTime(a.startTime) - toTime(b.startTime) ||
                compareFlag(a.highlighted, b.highlighted) ||
                a.id - b.id
            );
        }

        return toTime(b.startTime) - toTime(a.startTime) || a.id - b.id;
    });
}
