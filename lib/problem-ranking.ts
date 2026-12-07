import type { Problem } from '@/lib/types';

/** How the metrics on a problem's leaderboard run, when the metric is what orders it. */
export function getMetricOrder(
    problem: Pick<Problem, 'ranking'>,
): 'ascending' | 'descending' | undefined {
    if (problem.ranking?.shownRanking !== 'METRIC') return undefined;
    return problem.ranking.metricDirection === 'MINIMIZE' ? 'ascending' : 'descending';
}
