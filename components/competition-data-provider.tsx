'use client';

import React, { createContext, useContext } from 'react';
import type { CurrentCompetitionState } from '@/lib/current-competition';
import type { LiveCompetition } from '@/lib/live-competitions';

export type CompetitionData = CurrentCompetitionState & {
    authenticated: boolean;
    /** Account that owned the identity presentation when this layout was rendered. */
    identityAccountId?: string | null;
    /**
     * The competitions that ran when the page was rendered, the one that closes first
     * leading: the public ones and the ones the caller takes part in. Empty for a caller
     * competition mode restricts, who is already kept to their round.
     */
    liveCompetitions?: LiveCompetition[];
    /** The server's clock at that moment, so that the browser counts from the same time. */
    serverNow?: string | null;
};

const CompetitionDataContext = createContext<CompetitionData | undefined>(undefined);

export function ProtectedDataProvider({
    value,
    children,
}: {
    value: CompetitionData;
    children: React.ReactNode;
}) {
    return (
        <CompetitionDataContext.Provider value={value}>{children}</CompetitionDataContext.Provider>
    );
}

export function useCompetitionData(): CompetitionData {
    const ctx = useContext(CompetitionDataContext);
    // Return a safe empty object when provider is missing to avoid crashes.
    return (
        ctx ?? {
            isAnyCompetitionOngoing: false,
            isProfileConfirmed: false,
            participantName: null,
            avatar: null,
            username: null,
            unavailable: false,
            authenticated: false,
            liveCompetitions: [],
            serverNow: null,
        }
    );
}

/** A client-side account switch can outlive the server-rendered layout. */
export function useAccountIdentityPresentation(accountId: string | null) {
    const data = useCompetitionData();
    return accountId && data.authenticated && accountId === data.identityAccountId
        ? (data.identityPresentation ?? null)
        : null;
}
