'use client';

import { useEffect, useRef, useState } from 'react';

import { TheoryQuizPlayer } from '@/components/theory/theory-quiz-player';
import { TheoryResults } from '@/components/theory/theory-results';
import { TheorySimulationPlayer } from '@/components/theory/theory-simulation-player';
import { trackLater } from '@/lib/analytics/later';
import type { TheorySession } from '@/lib/theory';

/**
 * A theory session from start to results (task T-17). A quiz stays on its last question
 * until the student has read its explanation; a simulation goes to the results as soon
 * as it ends.
 */
export function TheorySessionPlayer({ initial }: { initial: TheorySession }) {
    const [session, setSession] = useState(initial);
    const [showResults, setShowResults] = useState(initial.finished);

    // Opening a session and finishing it are the two steps worth counting: how many of
    // the sessions that are opened are also finished, and with what score.
    const reported = useRef({ opened: false, completed: initial.finished });
    useEffect(() => {
        if (reported.current.opened) return;
        reported.current.opened = true;
        void trackLater('theory_session_open', {
            eventCategory: 'theory',
            sessionKind: initial.kind,
            sessionFinished: initial.finished,
            questionCount: initial.questions.length,
        });
    }, [initial.kind, initial.finished, initial.questions.length]);
    useEffect(() => {
        if (!session.finished || reported.current.completed) return;
        reported.current.completed = true;
        void trackLater('theory_session_complete', {
            eventCategory: 'theory',
            sessionKind: session.kind,
            questionCount: session.questions.length,
            score: session.score ?? undefined,
            maxScore: session.maxScore,
        });
    }, [session.finished, session.kind, session.questions.length, session.score, session.maxScore]);

    if (session.kind === 'SIMULATION') {
        return session.finished ? (
            <TheoryResults session={session} />
        ) : (
            <TheorySimulationPlayer session={session} onSession={setSession} />
        );
    }

    return session.finished && showResults ? (
        <TheoryResults session={session} />
    ) : (
        <TheoryQuizPlayer
            session={session}
            onSession={setSession}
            onShowResults={() => setShowResults(true)}
        />
    );
}
