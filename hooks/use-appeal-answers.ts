'use client';

import { useEffect, useRef, useState } from 'react';

import { getMyAppeals, type AppealResponse } from '@/lib/api';
import { onNotificationArrival } from '@/lib/realtime/notification-arrivals';

type Options = {
    competitionId: number;
    /** One of the appeals on the page has no answer yet. */
    waiting: boolean;
    /** Nothing is asked for now. What arrives meanwhile is asked for afterwards. */
    paused: boolean;
    /** Gets the appeals as they are now. */
    onAnswer: (appeals: AppealResponse[]) => void;
};

/**
 * Keeps the appeals on an open page up to date with the committee's answers: they are asked for
 * again when the notification of an answer arrives.
 *
 * What is sent while a phone is locked, a laptop sleeps or the connection is gone never arrives.
 * So while an appeal waits, they are also asked for when somebody comes back to the page, or
 * back online.
 */
export function useAppealAnswers({ competitionId, waiting, paused, onAnswer }: Options): void {
    /** Counts the occasions to ask. It only grows, so that none is lost while one is served. */
    const [occasions, setOccasions] = useState(0);
    const served = useRef(0);

    useEffect(
        () =>
            onNotificationArrival(({ type, relatedEntityId }) => {
                if (type === 'APPEAL_REVIEWED' && relatedEntityId === competitionId) {
                    setOccasions((count) => count + 1);
                }
            }),
        [competitionId],
    );

    useEffect(() => {
        if (!waiting) return;
        const onReturn = () => {
            if (document.visibilityState === 'visible') setOccasions((count) => count + 1);
        };
        document.addEventListener('visibilitychange', onReturn);
        window.addEventListener('online', onReturn);
        return () => {
            document.removeEventListener('visibilitychange', onReturn);
            window.removeEventListener('online', onReturn);
        };
    }, [waiting]);

    useEffect(() => {
        if (paused || occasions === served.current) return;
        let active = true;
        getMyAppeals(competitionId, { background: true })
            .then((appeals) => {
                if (!active) return;
                served.current = occasions;
                onAnswer(appeals);
            })
            .catch(() => {
                // The page keeps what it shows, and asks again at the next occasion.
            });
        return () => {
            active = false;
        };
    }, [competitionId, occasions, onAnswer, paused]);
}
