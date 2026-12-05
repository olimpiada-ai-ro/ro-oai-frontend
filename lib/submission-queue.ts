import { fetchApi } from '@/lib/api';
import type { Problem } from '@/lib/types';

/**
 * The evaluation queue and a round's submission limit (task R-09). Mirrors what
 * `GET /submissions/pending` answers and the limit fields of `GET /problems/{id}`.
 */

/** One of the caller's submissions that waits to be evaluated. */
export type PendingSubmission = {
    id: number;
    problemId: number;
    problemTitle: string;
    status: string;
    submittedAt: string;
    queuedAt: string;
    /**
     * 1 = next to be evaluated, counted over everyone's waiting submissions in the queue
     * of this submission's own evaluator. Null for a submission that has waited more than
     * six hours: it is stuck, not queued.
     */
    position: number | null;
    /** Estimated seconds until it is evaluated; null when that cannot be estimated. */
    etaSeconds: number | null;
};

/**
 * The queue a new submission would join. Asked with a problem, it is the queue of that
 * problem's evaluator (problems scored by an external evaluator have one of their own);
 * asked without, the platform's own.
 */
export type SubmissionQueue = {
    /** Everyone's submissions that wait to be evaluated. */
    waiting: number;
    /** The wait a submission sent now would have, in seconds; null when unknown. */
    etaSeconds: number | null;
};

export type PendingSubmissions = {
    submissions: PendingSubmission[];
    queue: SubmissionQueue;
};

/** How often the queue is asked again while a submission waits. */
export const SUBMISSION_QUEUE_POLL_MS = 15_000;

function finiteOrNull(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Keeps what the contract promises and drops the rest. A submission without a usable
 * place, be it stuck or from a server that does not send places yet, stays in the list
 * with no place, so its row shows the page as it was before instead of broken texts.
 */
export function readPendingSubmissions(value: unknown): PendingSubmissions {
    const body = (value && typeof value === 'object' ? value : {}) as {
        submissions?: unknown;
        queue?: { waiting?: unknown; etaSeconds?: unknown } | null;
    };
    const rows = Array.isArray(body.submissions) ? body.submissions : [];
    const submissions = rows.flatMap((row): PendingSubmission[] => {
        const entry = (row && typeof row === 'object' ? row : {}) as Partial<PendingSubmission>;
        const id = finiteOrNull(entry.id);
        if (id === null) return [];
        const place = finiteOrNull(entry.position);
        const position = place !== null && place >= 1 ? Math.floor(place) : null;
        const eta = position === null ? null : finiteOrNull(entry.etaSeconds);
        return [
            {
                id,
                problemId: finiteOrNull(entry.problemId) ?? 0,
                problemTitle: typeof entry.problemTitle === 'string' ? entry.problemTitle : '',
                status: typeof entry.status === 'string' ? entry.status : 'PROCESSING',
                submittedAt: typeof entry.submittedAt === 'string' ? entry.submittedAt : '',
                queuedAt: typeof entry.queuedAt === 'string' ? entry.queuedAt : '',
                position,
                etaSeconds: eta === null ? null : Math.max(0, eta),
            },
        ];
    });
    const queueEta = finiteOrNull(body.queue?.etaSeconds);
    return {
        submissions,
        queue: {
            waiting: Math.max(0, Math.floor(finiteOrNull(body.queue?.waiting) ?? 0)),
            etaSeconds: queueEta === null ? null : Math.max(0, queueEta),
        },
    };
}

/**
 * The caller's waiting submissions and the queue a new submission to `problemId` would
 * join, or null when they cannot be loaded. Without a problem the queue is the platform's
 * own evaluator.
 */
export async function fetchPendingSubmissions(
    problemId?: number | string,
): Promise<PendingSubmissions | null> {
    try {
        const query = problemId === undefined ? '' : `?problemId=${encodeURIComponent(problemId)}`;
        const res = await fetchApi(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/submissions/pending${query}`,
        );
        return res.ok ? readPendingSubmissions(await res.json()) : null;
    } catch (error) {
        console.error('[Submission queue] Failed to load:', error);
        return null;
    }
}

/**
 * The submissions among `watched` that the queue no longer lists: they were evaluated,
 * whether or not the page heard of it. A stuck submission is still listed, so it is not
 * one of them.
 */
export function submissionsGoneFromQueue(
    watched: Iterable<number>,
    pending: Pick<PendingSubmissions, 'submissions'>,
): number[] {
    const waiting = new Set(pending.submissions.map((submission) => submission.id));
    return [...new Set(watched)].filter((id) => !waiting.has(id));
}

/**
 * Whether one of the caller's submissions to this problem has a place in the queue. The
 * answer lists their submissions to every problem, each within its own evaluator's queue;
 * only those to this problem are surely in the queue a new one would join.
 */
export function hasPlaceInQueue(
    pending: Pick<PendingSubmissions, 'submissions'>,
    problemId: number,
): boolean {
    return pending.submissions.some(
        (submission) => submission.problemId === problemId && submission.position !== null,
    );
}

/** How a wait is spoken of. */
export type QueueWait =
    | { unit: 'seconds'; count: number }
    | { unit: 'minutes'; count: number }
    | { unit: 'overHour' };

/**
 * A wait in words: seconds under a minute (to the nearest five), whole minutes after,
 * and "over an hour" above sixty minutes.
 */
export function describeQueueWait(etaSeconds: number): QueueWait {
    const seconds = Number.isFinite(etaSeconds) ? Math.max(0, etaSeconds) : 0;
    if (seconds > 3600) return { unit: 'overHour' };
    if (seconds < 60) {
        return { unit: 'seconds', count: Math.min(55, Math.max(5, Math.round(seconds / 5) * 5)) };
    }
    return { unit: 'minutes', count: Math.round(seconds / 60) };
}

/** The messages a wait needs: `seconds` and `minutes` take a `count`. */
export type QueueWaitTranslator = (
    key: 'seconds' | 'minutes' | 'overHour',
    values?: { count: number },
) => string;

/** A wait in the reader's language, e.g. "aproximativ 2 minute" or "peste o oră". */
export function formatQueueWait(etaSeconds: number, translate: QueueWaitTranslator): string {
    const wait = describeQueueWait(etaSeconds);
    return wait.unit === 'overHour'
        ? translate('overHour')
        : translate(wait.unit, { count: wait.count });
}

/** A student's place under the round's submission limit; all null outside a running round. */
export type SubmissionAllowance = {
    used: number | null;
    left: number | null;
    /** When the round stops taking submissions. */
    closeAt: string | null;
};

type AllowanceFields = Pick<Problem, 'submissionsUsed' | 'submissionsLeft' | 'submissionsCloseAt'>;

export function readSubmissionAllowance(problem: AllowanceFields): SubmissionAllowance {
    const closeAt = problem.submissionsCloseAt;
    return {
        used: finiteOrNull(problem.submissionsUsed),
        left: finiteOrNull(problem.submissionsLeft),
        closeAt: typeof closeAt === 'string' && closeAt ? closeAt : null,
    };
}

/** The allowance once one more submission was accepted. */
export function countSubmission(allowance: SubmissionAllowance): SubmissionAllowance {
    return {
        ...allowance,
        used: allowance.used === null ? null : allowance.used + 1,
        left: allowance.left === null ? null : Math.max(0, allowance.left - 1),
    };
}

/** The allowance as the server counts it now, or null when it cannot be loaded. */
export async function fetchSubmissionAllowance(
    problemId: number | string,
): Promise<SubmissionAllowance | null> {
    try {
        const res = await fetchApi(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/problems/${encodeURIComponent(problemId)}`,
        );
        return res.ok ? readSubmissionAllowance((await res.json()) as AllowanceFields) : null;
    } catch (error) {
        console.error('[Submission queue] Failed to load the submission limit:', error);
        return null;
    }
}

/**
 * Submissions left to show: the round's own count when the server sends it, and
 * otherwise the limit minus every submission the student ever made on the problem.
 */
export function remainingSubmissions(
    allowance: Pick<SubmissionAllowance, 'left'>,
    limit: number,
    totalSubmissions: number,
): number {
    return allowance.left ?? Math.max(0, limit - totalSubmissions);
}

const ROMANIA = 'Europe/Bucharest';

function romanianDay(value: Date): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: ROMANIA,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(value);
}

/**
 * When submissions close, in Romanian time whatever the device's zone: the hour alone
 * on the day itself, with the date on any other day. Empty for what is not an instant.
 * Formatted in the reader's language; English keeps its British day-month order.
 */
export function formatSubmissionsClose(closeAt: string, locale: string, now: Date): string {
    const date = new Date(closeAt);
    if (Number.isNaN(date.getTime())) return '';
    const sameDay = romanianDay(date) === romanianDay(now);
    return new Intl.DateTimeFormat(locale === 'ro' ? 'ro-RO' : locale === 'en' ? 'en-GB' : locale, {
        timeZone: ROMANIA,
        ...(sameDay ? {} : { day: 'numeric', month: 'short' }),
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

/** Whether an instant has passed; false for what is not an instant. */
export function hasPassed(instant: string | null, now: number): boolean {
    if (!instant) return false;
    const at = Date.parse(instant);
    return !Number.isNaN(at) && at <= now;
}
