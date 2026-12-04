import { cache } from 'react';

import { fetchApi } from '@/lib/api';

export type CompetitionModeScope = 'PARTICIPANTS' | 'EVERYONE';

export type CurrentCompetitionState = {
    /**
     * Whether competition mode restricts this caller (task Q-07): the mode is on and they
     * take part in one of its rounds. False for visitors and for everybody else, even
     * while a round runs, unless an administrator applied the mode to everybody (the
     * scope `EVERYONE`, kept for on-site stages).
     */
    isAnyCompetitionOngoing: boolean;
    /**
     * Why practice is closed for the caller, when it is: `PARTICIPANTS` when they take
     * part in a round the mode is on for, `EVERYONE` when an administrator closed practice
     * for everybody. Null when practice is open, or when an older backend does not say.
     */
    competitionModeScope: CompetitionModeScope | null;
    isProfileConfirmed: boolean;
    participantName: string | null;
    avatar: string | null;
    username: string | null;
    /**
     * True when the state could not be loaded. Callers must not gate routes on an
     * unavailable state; the backend still enforces competition mode on its own APIs.
     */
    unavailable: boolean;
};

/** Neutral state used when the backend cannot answer: no redirects, no competition mode. */
export const UNAVAILABLE_COMPETITION_STATE: Readonly<CurrentCompetitionState> = Object.freeze({
    isAnyCompetitionOngoing: false,
    competitionModeScope: null,
    isProfileConfirmed: true,
    participantName: null,
    avatar: null,
    username: null,
    unavailable: true,
});

/**
 * Loads the competition-mode state. A failure degrades to the neutral state instead of
 * throwing, because every page (including privacy and terms) depends on this call.
 */
export async function loadCurrentCompetitionState(): Promise<CurrentCompetitionState> {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL!;

    try {
        const response = await fetchApi(`${baseUrl}/competitions/current/join`);

        if (!response.ok) {
            console.error(`[current-competition] Unable to load state: HTTP ${response.status}`);
            return { ...UNAVAILABLE_COMPETITION_STATE };
        }

        const data = (await response.json()) as Partial<CurrentCompetitionState>;

        return {
            isAnyCompetitionOngoing: Boolean(data.isAnyCompetitionOngoing),
            competitionModeScope:
                data.isAnyCompetitionOngoing &&
                (data.competitionModeScope === 'PARTICIPANTS' ||
                    data.competitionModeScope === 'EVERYONE')
                    ? data.competitionModeScope
                    : null,
            isProfileConfirmed: Boolean(data.isProfileConfirmed),
            participantName: data.participantName ?? null,
            avatar: data.avatar ?? null,
            username: data.username ?? null,
            unavailable: false,
        };
    } catch (error) {
        console.error('[current-competition] Unable to load state:', error);
        return { ...UNAVAILABLE_COMPETITION_STATE };
    }
}

/**
 * Canonical competition-mode state for the current request. React's request-scoped
 * cache lets the protected layout and homepage share the same authenticated call.
 */
export const getCurrentCompetitionState = cache(loadCurrentCompetitionState);
