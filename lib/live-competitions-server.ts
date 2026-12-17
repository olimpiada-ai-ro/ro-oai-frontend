import { cache } from 'react';

import { fetchApi } from '@/lib/api';
import { getSession } from '@/lib/auth';
import {
    getCompetitionContent,
    type TranslatableCompetition,
} from '@/lib/competition-translations';
import { compareRunningCompetitions, getCompetitionStatus } from '@/lib/competition-utils';
import { isHomepageCompetition } from '@/lib/homepage';
import type { LiveCompetition } from '@/lib/live-competitions';
import { fetchPublicApi } from '@/lib/public-api';
import type { CompetitionUserListResponse, Locale, Page } from '@/lib/types';

/**
 * Whether a competition of the backend's list is promoted to this caller right now: it
 * runs, it is not a fixture or a competition kept off the home page, and the caller was
 * neither disabled in it nor disqualified from it. The list itself already holds only
 * the public competitions and the ones the caller takes part in.
 */
export function isPromotedWhileRunning(
    competition: CompetitionUserListResponse,
    now: Date = new Date(),
): boolean {
    return (
        isHomepageCompetition(competition) &&
        competition.disqualified !== true &&
        getCompetitionStatus(competition.startTime, competition.endTime, now) === 'in_progress'
    );
}

/** The running competitions of a list, the one that closes first leading. */
export function selectRunningCompetitions(
    competitions: readonly CompetitionUserListResponse[],
    now: Date = new Date(),
): CompetitionUserListResponse[] {
    const seen = new Set<number>();

    return competitions
        .filter((competition) => {
            if (seen.has(competition.id) || !isPromotedWhileRunning(competition, now)) {
                return false;
            }
            seen.add(competition.id);
            return true;
        })
        .sort(compareRunningCompetitions);
}

/** A running competition with its name and summary in the reader's language. */
export function toLiveCompetition(
    competition: CompetitionUserListResponse,
    locale: Locale,
): LiveCompetition {
    const content = getCompetitionContent(
        competition as unknown as TranslatableCompetition,
        locale,
    );
    const description =
        content.shortDescription && content.shortDescription !== content.name
            ? content.shortDescription
            : '';

    return {
        id: competition.id,
        name: content.name,
        description,
        startTime: competition.startTime,
        endTime: competition.endTime,
        joined: competition.joined === true,
    };
}

/** {@link selectRunningCompetitions}, ready to be shown in the given language. */
export function selectLiveCompetitions(
    competitions: readonly CompetitionUserListResponse[],
    locale: Locale,
    now: Date = new Date(),
): LiveCompetition[] {
    return selectRunningCompetitions(competitions, now).map((competition) =>
        toLiveCompetition(competition, locale),
    );
}

export type RunningCompetitionsResult = {
    competitions: CompetitionUserListResponse[];
    /** The list could not be loaded. Callers show nothing instead of failing the page. */
    unavailable: boolean;
};

/** Every page waits for this call, so a slow backend must not hold the page for long. */
const RUNNING_COMPETITIONS_TIMEOUT_MS = 3_000;
/** Visitors without an account all get the same answer; it is shared for this long. */
const VISITOR_REVALIDATE_SECONDS = 30;

/**
 * Loads the competitions that run now for the current caller: the public ones and the
 * ones they take part in. `status` asks the backend for just those; a backend that does
 * not know the parameter yet answers with its whole first page, and the callers filter
 * by time themselves either way.
 */
export async function loadRunningCompetitions(): Promise<RunningCompetitionsResult> {
    const url = new URL('/competitions', `${process.env.NEXT_PUBLIC_API_BASE_URL}/`);
    url.searchParams.set('page', '0');
    url.searchParams.set('size', '100');
    url.searchParams.set('status', 'IN_PROGRESS');

    try {
        const signal = AbortSignal.timeout(RUNNING_COMPETITIONS_TIMEOUT_MS);
        const session = await getSession();
        const response = session
            ? await fetchApi(url, { signal })
            : await fetchPublicApi(url, {
                  signal,
                  next: { revalidate: VISITOR_REVALIDATE_SECONDS },
              });

        if (!response.ok) {
            console.error(`[live-competitions] Unable to load: HTTP ${response.status}`);
            return { competitions: [], unavailable: true };
        }

        const page = (await response.json()) as Partial<Page<CompetitionUserListResponse>>;
        const content = Array.isArray(page.content) ? page.content : [];

        return { competitions: selectRunningCompetitions(content), unavailable: false };
    } catch (error) {
        // A sign-out redirect raised while refreshing the session must still happen.
        if (isNextRedirect(error)) throw error;

        console.error('[live-competitions] Unable to load:', error);
        return { competitions: [], unavailable: true };
    }
}

function isNextRedirect(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'digest' in error &&
        String(error.digest).startsWith('NEXT_REDIRECT')
    );
}

/**
 * The running competitions of the current request. React's request-scoped cache lets
 * the layout, the home page and the competitions page share one call.
 */
export const getRunningCompetitions = cache(loadRunningCompetitions);
