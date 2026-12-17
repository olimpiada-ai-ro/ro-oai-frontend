import { cache } from 'react';

import { fetchApi } from '@/lib/api';
import {
    normalizeIdentityPresentation,
    type IdentityPresentation,
} from '@/lib/identity-presentation';

export type CurrentCompetitionState = {
    identityPresentation?: IdentityPresentation | null;
    /** Granted by the server, independently of registration in any round. */
    testAccess?: boolean;
    /** Whether competition mode closes practice for everyone, including visitors. */
    isAnyCompetitionOngoing: boolean;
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
            testAccess: data.testAccess === true,
            identityPresentation: normalizeIdentityPresentation(data.identityPresentation),
            isAnyCompetitionOngoing: Boolean(data.isAnyCompetitionOngoing),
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
