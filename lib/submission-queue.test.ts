import { createTranslator } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import {
    countSubmission,
    describeQueueWait,
    fetchPendingSubmissions,
    fetchSubmissionAllowance,
    formatQueueWait,
    formatSubmissionsClose,
    hasPassed,
    hasPlaceInQueue,
    readPendingSubmissions,
    readSubmissionAllowance,
    remainingSubmissions,
    submissionsGoneFromQueue,
    type QueueWaitTranslator,
} from '@/lib/submission-queue';

/** The answer of `GET /submissions/pending` as the contract gives it. */
const contractAnswer = {
    submissions: [
        {
            id: 99123,
            problemId: 203,
            problemTitle: 'Roboți în labirint',
            status: 'PROCESSING',
            submittedAt: '2026-12-04T10:15:30Z',
            queuedAt: '2026-12-04T10:15:30Z',
            position: 3,
            etaSeconds: 95,
        },
    ],
    queue: { waiting: 12, etaSeconds: 140 },
};

const roWait = createTranslator({
    locale: 'ro',
    messages: roMessages,
    namespace: 'problems.queue.wait',
}) as QueueWaitTranslator;
const enWait = createTranslator({
    locale: 'en',
    messages: enMessages,
    namespace: 'problems.queue.wait',
}) as QueueWaitTranslator;

describe('the evaluation queue (R-09)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.test';
    });

    it('reads the contract answer as it is', () => {
        expect(readPendingSubmissions(contractAnswer)).toEqual(contractAnswer);
    });

    it('keeps a place whose wait cannot be estimated', () => {
        const answer = readPendingSubmissions({
            submissions: [{ ...contractAnswer.submissions[0], etaSeconds: null }],
            queue: { waiting: 4, etaSeconds: null },
        });
        expect(answer.submissions[0]).toMatchObject({ position: 3, etaSeconds: null });
        expect(answer.queue).toEqual({ waiting: 4, etaSeconds: null });
    });

    it('keeps a stuck submission in the list, without a place or a wait', () => {
        // After six hours the server sends no place: the submission is stuck, not queued.
        const answer = readPendingSubmissions({
            submissions: [{ ...contractAnswer.submissions[0], position: null, etaSeconds: null }],
            queue: { waiting: 4, etaSeconds: 60 },
        });
        expect(answer.submissions).toHaveLength(1);
        expect(answer.submissions[0]).toMatchObject({
            id: 99123,
            position: null,
            etaSeconds: null,
        });
        // A wait without a place means nothing.
        expect(
            readPendingSubmissions({
                submissions: [{ ...contractAnswer.submissions[0], position: null, etaSeconds: 30 }],
            }).submissions[0].etaSeconds,
        ).toBeNull();
    });

    it('gives no place for a server that does not send places yet', () => {
        // The endpoint existed before the queue fields: no `queue`, no `position`.
        const {
            position: _position,
            etaSeconds: _eta,
            queuedAt: _queuedAt,
            ...old
        } = contractAnswer.submissions[0];
        expect(readPendingSubmissions({ submissions: [old] })).toEqual({
            submissions: [{ ...old, queuedAt: '', position: null, etaSeconds: null }],
            queue: { waiting: 0, etaSeconds: null },
        });
    });

    it('survives an answer that is not the contract at all', () => {
        const empty = { submissions: [], queue: { waiting: 0, etaSeconds: null } };
        expect(readPendingSubmissions(null)).toEqual(empty);
        expect(readPendingSubmissions('nope')).toEqual(empty);
        // Entries without an id are dropped; a place that is no place is none.
        const odd = readPendingSubmissions({
            submissions: [null, { id: 'x', position: 1 }, { id: 5, position: 0 }],
            queue: { waiting: -3, etaSeconds: 'soon' },
        });
        expect(odd.queue).toEqual(empty.queue);
        expect(odd.submissions).toHaveLength(1);
        expect(odd.submissions[0]).toMatchObject({ id: 5, position: null, etaSeconds: null });
    });

    it('asks for the queue a new submission to the problem would join', async () => {
        mocks.fetchApi.mockResolvedValue(Response.json(contractAnswer));

        await expect(fetchPendingSubmissions(203)).resolves.toEqual(contractAnswer);
        expect(mocks.fetchApi).toHaveBeenCalledWith(
            'https://api.example.test/submissions/pending?problemId=203',
        );
    });

    it("asks for the platform's own queue without a problem", async () => {
        mocks.fetchApi.mockResolvedValue(Response.json(contractAnswer));

        await expect(fetchPendingSubmissions()).resolves.toEqual(contractAnswer);
        expect(mocks.fetchApi).toHaveBeenCalledWith('https://api.example.test/submissions/pending');
    });

    it('is null when the queue cannot be loaded', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.fetchApi.mockResolvedValueOnce(new Response('', { status: 503 }));
        await expect(fetchPendingSubmissions()).resolves.toBeNull();

        mocks.fetchApi.mockRejectedValueOnce(new TypeError('offline'));
        await expect(fetchPendingSubmissions()).resolves.toBeNull();
        expect(logged).toHaveBeenCalledTimes(1);
        logged.mockRestore();
    });

    it('names the watched submissions the queue no longer lists', () => {
        const pending = readPendingSubmissions(contractAnswer);
        expect(submissionsGoneFromQueue([99123], pending)).toEqual([]);
        expect(submissionsGoneFromQueue([99123, 7, 7, 8], pending)).toEqual([7, 8]);
        expect(submissionsGoneFromQueue([], pending)).toEqual([]);
    });

    it('does not take a stuck submission for one that left the queue', () => {
        const pending = readPendingSubmissions({
            submissions: [{ ...contractAnswer.submissions[0], position: null, etaSeconds: null }],
        });
        expect(submissionsGoneFromQueue([99123], pending)).toEqual([]);
    });

    it("knows whether a student's submission to this problem has a place", () => {
        const queued = readPendingSubmissions(contractAnswer);
        expect(hasPlaceInQueue(queued, 203)).toBe(true);
        // A submission to another problem waits in that problem's queue.
        expect(hasPlaceInQueue(queued, 204)).toBe(false);
        // A stuck one has no place.
        const stuck = readPendingSubmissions({
            submissions: [{ ...contractAnswer.submissions[0], position: null }],
        });
        expect(hasPlaceInQueue(stuck, 203)).toBe(false);
        expect(hasPlaceInQueue({ submissions: [] }, 203)).toBe(false);
    });
});

describe('the wait in words (R-09)', () => {
    it('speaks in seconds under a minute, to the nearest five', () => {
        expect(describeQueueWait(37)).toEqual({ unit: 'seconds', count: 35 });
        expect(describeQueueWait(38)).toEqual({ unit: 'seconds', count: 40 });
        // Never "0 seconds", and never a minute spelled as sixty seconds.
        expect(describeQueueWait(0)).toEqual({ unit: 'seconds', count: 5 });
        expect(describeQueueWait(59)).toEqual({ unit: 'seconds', count: 55 });
    });

    it('speaks in whole minutes from one minute to sixty', () => {
        expect(describeQueueWait(60)).toEqual({ unit: 'minutes', count: 1 });
        expect(describeQueueWait(95)).toEqual({ unit: 'minutes', count: 2 });
        expect(describeQueueWait(140)).toEqual({ unit: 'minutes', count: 2 });
        expect(describeQueueWait(3600)).toEqual({ unit: 'minutes', count: 60 });
    });

    it('says "over an hour" above sixty minutes', () => {
        expect(describeQueueWait(3601)).toEqual({ unit: 'overHour' });
        expect(describeQueueWait(86_400)).toEqual({ unit: 'overHour' });
    });

    it('treats what is not a wait as none', () => {
        expect(describeQueueWait(-20)).toEqual({ unit: 'seconds', count: 5 });
        expect(describeQueueWait(Number.NaN)).toEqual({ unit: 'seconds', count: 5 });
    });

    it('uses the Romanian plural forms', () => {
        expect(formatQueueWait(5, roWait)).toBe('aproximativ 5 secunde');
        expect(formatQueueWait(30, roWait)).toBe('aproximativ 30 de secunde');
        expect(formatQueueWait(60, roWait)).toBe('aproximativ un minut');
        expect(formatQueueWait(140, roWait)).toBe('aproximativ 2 minute');
        expect(formatQueueWait(19 * 60, roWait)).toBe('aproximativ 19 minute');
        expect(formatQueueWait(20 * 60, roWait)).toBe('aproximativ 20 de minute');
        expect(formatQueueWait(3601, roWait)).toBe('peste o oră');
    });

    it('reads naturally in English too', () => {
        expect(formatQueueWait(30, enWait)).toBe('about 30 seconds');
        expect(formatQueueWait(60, enWait)).toBe('about 1 minute');
        expect(formatQueueWait(140, enWait)).toBe('about 2 minutes');
        expect(formatQueueWait(4000, enWait)).toBe('over an hour');
    });
});

describe("the round's submission limit (R-09)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.test';
    });

    it('reads the limit fields of a problem, null outside a running round', () => {
        expect(
            readSubmissionAllowance({
                submissionsUsed: 4,
                submissionsLeft: 6,
                submissionsCloseAt: '2026-12-04T11:55:00Z',
            }),
        ).toEqual({ used: 4, left: 6, closeAt: '2026-12-04T11:55:00Z' });
        expect(
            readSubmissionAllowance({
                submissionsUsed: null,
                submissionsLeft: null,
                submissionsCloseAt: null,
            }),
        ).toEqual({ used: null, left: null, closeAt: null });
        // A server from before the fields existed sends none of them.
        expect(readSubmissionAllowance({})).toEqual({ used: null, left: null, closeAt: null });
    });

    it("shows the round's own count and not every submission on the problem", () => {
        // 14 submissions over time, 4 of them in this round: 6 are left, not -4.
        expect(remainingSubmissions({ left: 6 }, 10, 14)).toBe(6);
        expect(remainingSubmissions({ left: 0 }, 10, 3)).toBe(0);
    });

    it('falls back to the old count without the fields, never below zero', () => {
        expect(remainingSubmissions({ left: null }, 10, 3)).toBe(7);
        expect(remainingSubmissions({ left: null }, 10, 14)).toBe(0);
    });

    it('counts an accepted upload at once', () => {
        expect(countSubmission({ used: 4, left: 6, closeAt: 'x' })).toEqual({
            used: 5,
            left: 5,
            closeAt: 'x',
        });
        expect(countSubmission({ used: 10, left: 0, closeAt: null }).left).toBe(0);
        expect(countSubmission({ used: null, left: null, closeAt: null })).toEqual({
            used: null,
            left: null,
            closeAt: null,
        });
    });

    it('asks the problem again for the count the server keeps', async () => {
        mocks.fetchApi.mockResolvedValue(
            Response.json({
                id: 203,
                submissionsUsed: 5,
                submissionsLeft: 5,
                submissionsCloseAt: '2026-12-04T11:55:00Z',
            }),
        );

        await expect(fetchSubmissionAllowance(203)).resolves.toEqual({
            used: 5,
            left: 5,
            closeAt: '2026-12-04T11:55:00Z',
        });
        expect(mocks.fetchApi).toHaveBeenCalledWith('https://api.example.test/problems/203');
    });

    it('is null when the count cannot be loaded', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.fetchApi.mockResolvedValueOnce(new Response('', { status: 404 }));
        await expect(fetchSubmissionAllowance(203)).resolves.toBeNull();
        mocks.fetchApi.mockRejectedValueOnce(new TypeError('offline'));
        await expect(fetchSubmissionAllowance(203)).resolves.toBeNull();
        logged.mockRestore();
    });
});

describe('when submissions close (R-09)', () => {
    // 11:55 UTC on 4 December is 13:55 in Romania (UTC+2 in winter).
    const closeAt = '2026-12-04T11:55:00Z';

    it('shows the hour in Romanian time on the day itself', () => {
        const morning = new Date('2026-12-04T07:00:00Z');
        expect(formatSubmissionsClose(closeAt, 'ro', morning)).toBe('13:55');
        expect(formatSubmissionsClose(closeAt, 'en', morning)).toBe('13:55');
    });

    it('uses the summer offset in summer', () => {
        // 10:55 UTC on 15 June is 13:55 in Romania (UTC+3).
        const now = new Date('2027-06-15T06:00:00Z');
        expect(formatSubmissionsClose('2027-06-15T10:55:00Z', 'ro', now)).toBe('13:55');
    });

    it('adds the date when the round closes on another Romanian day', () => {
        const dayBefore = new Date('2026-12-03T09:00:00Z');
        // The punctuation between the date and the hour is left to the runtime's locale data.
        expect(formatSubmissionsClose(closeAt, 'ro', dayBefore)).toMatch(/^4 dec\b.*13:55$/);
        expect(formatSubmissionsClose(closeAt, 'en', dayBefore)).toMatch(/^4 Dec\b.*13:55$/);
        // 22:30 UTC on 3 December is already 4 December in Romania.
        expect(formatSubmissionsClose(closeAt, 'ro', new Date('2026-12-03T22:30:00Z'))).toBe(
            '13:55',
        );
    });

    it('is empty for what is not an instant', () => {
        expect(formatSubmissionsClose('soon', 'ro', new Date())).toBe('');
    });

    it('knows when the instant has passed', () => {
        const at = Date.parse(closeAt);
        expect(hasPassed(closeAt, at - 1)).toBe(false);
        expect(hasPassed(closeAt, at)).toBe(true);
        expect(hasPassed(null, at)).toBe(false);
        expect(hasPassed('soon', at)).toBe(false);
    });
});
