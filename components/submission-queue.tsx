'use client';

import { useEffect, useState } from 'react';
import { Clock3, Hourglass } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    formatQueueWait,
    formatSubmissionsClose,
    hasPassed,
    hasPlaceInQueue,
    type PendingSubmission,
    type PendingSubmissions,
} from '@/lib/submission-queue';

/** The longest delay a browser timer takes, a little under 25 days. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Whether an instant has passed, kept true to the clock while the page stays open. */
function useHasPassed(instant: string | null): boolean {
    const [passed, setPassed] = useState(() => hasPassed(instant, Date.now()));

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const check = () => {
            const now = Date.now();
            setPassed(hasPassed(instant, now));
            const left = instant ? Date.parse(instant) - now : Number.NaN;
            if (left > 0) timer = setTimeout(check, Math.min(left, MAX_TIMER_MS));
        };
        check();
        return () => clearTimeout(timer);
    }, [instant]);

    return passed;
}

/**
 * What a waiting row of the submissions list says (task R-09): its place in the queue
 * and the estimated wait. It stays the plain "evaluating" while the queue does not list
 * the submission, and for one without a place: after six hours it is stuck, not queued.
 */
export function SubmissionQueuePosition({ pending }: { pending: PendingSubmission | undefined }) {
    const t = useTranslations('problems');
    const tWait = useTranslations('problems.queue.wait');
    const position = pending?.position ?? null;
    const eta = pending?.etaSeconds ?? null;
    const text =
        position === null
            ? t('evaluating')
            : eta === null
              ? t('queue.position', { position })
              : t('queue.positionWithWait', { position, wait: formatQueueWait(eta, tWait) });

    return <span className="text-xs italic text-muted-foreground">{text}</span>;
}

/**
 * What a student should know before sending a solution (task R-09): when the round stops
 * taking submissions, and how long this problem's evaluation queue is while none of
 * their submissions to it has a place there. Renders nothing when there is nothing to say.
 */
export function SubmissionQueueNotice({
    problemId,
    closeAt,
    pending,
}: {
    problemId: number;
    /** When the round stops taking submissions; null outside a running round. */
    closeAt: string | null;
    /** The queue as asked for this problem. */
    pending: PendingSubmissions | null;
}) {
    const t = useTranslations('problems');
    const tWait = useTranslations('problems.queue.wait');
    const locale = useLocale();
    const closed = useHasPassed(closeAt);
    const closeTime = closeAt ? formatSubmissionsClose(closeAt, locale, new Date()) : '';
    const queue =
        pending && !hasPlaceInQueue(pending, problemId) && pending.queue.waiting > 0
            ? pending.queue
            : null;

    if (!closeTime && !queue) return null;

    return (
        <div
            role="status"
            className="space-y-2 border border-[var(--platform-line)] bg-[var(--platform-paper-strong)] px-3 py-3 text-sm leading-6 text-[var(--platform-ink-muted-strong)]"
        >
            {closeTime && (
                <p
                    className={
                        closed
                            ? 'flex gap-2 font-semibold text-[var(--platform-ink)]'
                            : 'flex gap-2'
                    }
                >
                    <Clock3 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        {closed
                            ? t('submissionsClose.closed', { time: closeTime })
                            : t('submissionsClose.at', { time: closeTime })}
                    </span>
                </p>
            )}
            {queue && (
                <p className="flex gap-2">
                    <Hourglass className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                        {queue.etaSeconds === null
                            ? t('queue.newSubmissionWaiting', { count: queue.waiting })
                            : t('queue.newSubmission', {
                                  wait: formatQueueWait(queue.etaSeconds, tWait),
                              })}
                    </span>
                </p>
            )}
        </div>
    );
}
