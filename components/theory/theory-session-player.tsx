'use client';

import { useState } from 'react';

import { TheoryQuizPlayer } from '@/components/theory/theory-quiz-player';
import { TheoryResults } from '@/components/theory/theory-results';
import { TheorySimulationPlayer } from '@/components/theory/theory-simulation-player';
import type { TheorySession } from '@/lib/theory';

/**
 * A theory session from start to results (task T-17). A quiz stays on its last question
 * until the student has read its explanation; a simulation goes to the results as soon
 * as it ends.
 */
export function TheorySessionPlayer({ initial }: { initial: TheorySession }) {
    const [session, setSession] = useState(initial);
    const [showResults, setShowResults] = useState(initial.finished);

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
