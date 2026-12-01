import { isFixtureCompetitionName } from '@/lib/homepage';

export const STARTER_PROBLEM_LIMIT = 3;

/** Parses the server-only STARTER_PROBLEM_IDS setting ("3,5,20") into unique problem ids. */
export function parseStarterProblemIds(value: string | undefined): number[] {
    if (!value) {
        return [];
    }

    const ids = value
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((id) => Number.isInteger(id) && id > 0);

    return [...new Set(ids)];
}

type StarterCandidate = {
    id: number;
    lastAttemptedScore: number | null;
    competitionName?: string | null;
};

/**
 * Picks the "Start here" problems from the easy catalog: the configured ones in their
 * configured order, otherwise the oldest easy problems, which are the classic introductory
 * tasks. Problems the student already scored on and smoke-test fixtures are skipped.
 */
export function selectStarterProblems<T extends StarterCandidate>(
    easyProblems: T[],
    configuredIds: number[],
    limit: number = STARTER_PROBLEM_LIMIT,
): T[] {
    const candidates = easyProblems.filter(
        (problem) =>
            problem.lastAttemptedScore === null &&
            !isFixtureCompetitionName(problem.competitionName),
    );

    if (configuredIds.length > 0) {
        const byId = new Map(candidates.map((problem) => [problem.id, problem]));
        return configuredIds
            .flatMap((id) => {
                const problem = byId.get(id);
                return problem ? [problem] : [];
            })
            .slice(0, limit);
    }

    return [...candidates].sort((a, b) => a.id - b.id).slice(0, limit);
}
