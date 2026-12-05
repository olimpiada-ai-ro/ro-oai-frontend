'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    SUBMISSION_QUEUE_POLL_MS,
    fetchPendingSubmissions,
    submissionsGoneFromQueue,
    type PendingSubmissions,
} from '@/lib/submission-queue';

type Options = {
    /** A signed-in student; nobody else has a queue to read. */
    enabled: boolean;
    problemId: number;
    /** The rows of the submissions list that still wait to be evaluated. */
    processingIds: readonly number[];
    /** A submission left the queue, so the list may show a row that is no longer true. */
    onSettled: () => void;
};

/**
 * The evaluation queue for a problem page (task R-09). It is read once when the page
 * opens and again whenever the waiting rows change, and asked every 15 seconds only
 * while the list shows a waiting row and the tab is visible; it stops with the page.
 *
 * Status updates reach the list over a websocket, and a missed message leaves a row
 * waiting forever. So when a submission that waited is no longer in the queue,
 * `onSettled` asks for the list again, once for each submission.
 */
export function useSubmissionQueue({ enabled, problemId, processingIds, onSettled }: Options): {
    pending: PendingSubmissions | null;
    refresh: () => void;
} {
    const [pending, setPending] = useState<PendingSubmissions | null>(null);
    const latestRequest = useRef(0);
    const enabledRef = useRef(enabled);
    const processingRef = useRef<readonly number[]>(processingIds);
    const onSettledRef = useRef(onSettled);
    /** This problem's submissions the queue listed last time. */
    const seenRef = useRef<Set<number>>(new Set());
    /** Submissions the list was already asked again for. */
    const reloadedRef = useRef<Set<number>>(new Set());

    useEffect(() => {
        onSettledRef.current = onSettled;
    });

    const refresh = useCallback(async () => {
        const request = ++latestRequest.current;
        // Asked with the problem, the queue is the one a new submission to it would join.
        const answer = await fetchPendingSubmissions(problemId);
        // Only the newest answer counts: an older one may be from before a row appeared.
        if (request !== latestRequest.current) return;
        if (!answer) {
            setPending(null);
            return;
        }
        const gone = submissionsGoneFromQueue(
            [...seenRef.current, ...processingRef.current],
            answer,
        ).filter((id) => !reloadedRef.current.has(id));
        seenRef.current = new Set(
            answer.submissions
                .filter((submission) => submission.problemId === problemId)
                .map((submission) => submission.id),
        );
        setPending(answer);
        if (gone.length > 0) {
            gone.forEach((id) => reloadedRef.current.add(id));
            onSettledRef.current();
        }
    }, [problemId]);

    const processingKey = processingIds.join(',');

    useEffect(() => {
        // Set here, right before the request that follows a change of the waiting rows.
        processingRef.current = processingKey === '' ? [] : processingKey.split(',').map(Number);
        enabledRef.current = enabled;
        if (!enabled) return;

        const waiting = processingKey !== '';
        let timer: ReturnType<typeof setInterval> | undefined;
        let asked = false;
        const sync = () => {
            const visible = document.visibilityState === 'visible';
            if (visible && (waiting || !asked)) {
                asked = true;
                void refresh();
            }
            if (visible && waiting && timer === undefined) {
                timer = setInterval(() => void refresh(), SUBMISSION_QUEUE_POLL_MS);
            }
            if (!visible && timer !== undefined) {
                clearInterval(timer);
                timer = undefined;
            }
        };
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => {
            document.removeEventListener('visibilitychange', sync);
            if (timer !== undefined) clearInterval(timer);
        };
    }, [enabled, processingKey, refresh]);

    // An answer that arrives after the page is gone is dropped.
    useEffect(
        () => () => {
            latestRequest.current += 1;
        },
        [],
    );

    const refreshNow = useCallback(() => {
        if (enabledRef.current) void refresh();
    }, [refresh]);

    return { pending: enabled ? pending : null, refresh: refreshNow };
}
