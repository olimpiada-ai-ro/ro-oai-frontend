/**
 * Competitions that run now, as the site shows them outside their own pages: the dot on
 * the header's "Competitions" entry, the notice under the header, and the cards on the
 * home page and on the competitions page.
 *
 * This file holds only what a browser needs (types, time arithmetic, the dismissal
 * cookie). Choosing the competitions from the backend's list happens on the server, in
 * `live-competitions-server.ts`.
 */

/** One competition in progress, with its texts already in the reader's language. */
export type LiveCompetition = {
    id: number;
    name: string;
    description: string;
    startTime: string;
    endTime: string;
    /** The caller takes part in it: the action reads "Continue" instead of "Join". */
    joined: boolean;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function toTime(value: string): number {
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : Number.NaN;
}

/** Whether the competition's window holds the moment, both ends included. */
export function isRunningAt(
    competition: Pick<LiveCompetition, 'startTime' | 'endTime'>,
    now: number,
): boolean {
    const start = toTime(competition.startTime);
    const end = toTime(competition.endTime);
    return Number.isFinite(start) && Number.isFinite(end) && start <= now && now <= end;
}

/**
 * The competitions of a list that still run at the given moment, in the list's order.
 * A page that stays open past a competition's end drops it without asking the server.
 */
export function stillRunning<T extends Pick<LiveCompetition, 'startTime' | 'endTime'>>(
    competitions: readonly T[],
    now: number,
): T[] {
    return competitions.filter((competition) => isRunningAt(competition, now));
}

export type TimeLeft = {
    value: number;
    unit: 'day' | 'hour' | 'minute';
    /** Less than a day is left: the cards and the notice stress the deadline. */
    closingSoon: boolean;
};

/**
 * The time left until the end, in the largest unit that does not overstate it: whole
 * days from two days up, whole hours from one hour up, and minutes (at least one) under
 * an hour. "5 days" means that five full days are left, never four and a half.
 */
export function getTimeLeft(endTime: string, now: number): TimeLeft | null {
    const end = toTime(endTime);
    if (!Number.isFinite(end)) return null;

    const remaining = end - now;
    if (remaining <= 0) return null;

    const closingSoon = remaining < DAY;
    if (remaining >= 2 * DAY) {
        return { value: Math.floor(remaining / DAY), unit: 'day', closingSoon };
    }
    if (remaining >= HOUR) {
        return { value: Math.floor(remaining / HOUR), unit: 'hour', closingSoon };
    }
    return { value: Math.max(1, Math.ceil(remaining / MINUTE)), unit: 'minute', closingSoon };
}

/** "in 5 days", in the reader's language. Null once the competition has ended. */
export function formatTimeLeft(locale: string, endTime: string, now: number): string | null {
    const left = getTimeLeft(endTime, now);
    if (!left) return null;

    try {
        return new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(
            left.value,
            left.unit,
        );
    } catch {
        return new Intl.RelativeTimeFormat('en', { numeric: 'always' }).format(
            left.value,
            left.unit,
        );
    }
}

/** How much of the competition's window has passed, from 0 to 1. */
export function getElapsedShare(startTime: string, endTime: string, now: number): number {
    const start = toTime(startTime);
    const end = toTime(endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;

    return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

/**
 * The reader closed the notice under the header: the cookie names the competitions that
 * ran at that moment. The server reads it, so that a closed notice is not drawn and then
 * removed again on every page.
 */
export const LIVE_NOTICE_DISMISSED_COOKIE = 'live-notice-dismissed';

/** A closed notice stays closed for at most this long; a new competition reopens it. */
export const LIVE_NOTICE_DISMISSAL_MAX_AGE_SECONDS = 60 * 24 * 60 * 60;

const MAX_DISMISSED_IDS = 40;

/** The competition ids of a dismissal cookie's value. Anything else in it is ignored. */
export function parseDismissedCompetitionIds(value: string | null | undefined): number[] {
    if (!value) return [];

    const ids = decodeURIComponentSafely(value)
        .split('.')
        .map((part) => (/^\d{1,15}$/.test(part) ? Number(part) : Number.NaN))
        .filter((id) => Number.isSafeInteger(id));

    return [...new Set(ids)].slice(0, MAX_DISMISSED_IDS);
}

function decodeURIComponentSafely(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return '';
    }
}

/** The cookie value for a set of dismissed competitions. */
export function serializeDismissedCompetitionIds(ids: readonly number[]): string {
    return [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id >= 0))]
        .slice(0, MAX_DISMISSED_IDS)
        .join('.');
}

/**
 * What the notice under the header shows: the first running competition the reader has
 * not closed it for, and how many others run beside it. Null when every running
 * competition was already closed, so that closing the notice once is enough until
 * something new starts.
 */
export function pickLiveNotice<T extends Pick<LiveCompetition, 'id'>>(
    live: readonly T[],
    dismissedIds: readonly number[],
): { competition: T; others: number } | null {
    const dismissed = new Set(dismissedIds);
    const competition = live.find((candidate) => !dismissed.has(candidate.id));
    if (!competition) return null;

    return { competition, others: live.length - 1 };
}

/** Pages whose own content is the competition, or where a notice has no place. */
const LIVE_NOTICE_HIDDEN_ROUTES = [
    '/competitions',
    '/competition-invitations',
    '/login',
    '/logout',
    '/profile/confirm',
    '/disabled',
    '/unsubscribe',
] as const;

/**
 * Whether the notice stays away from a page: the competitions pages show the same
 * competitions themselves, and the sign-in, confirmation and unsubscribe steps should
 * not send the reader elsewhere. `routePath` has no locale prefix.
 */
export function isLiveNoticeHiddenOn(routePath: string): boolean {
    return LIVE_NOTICE_HIDDEN_ROUTES.some(
        (route) => routePath === route || routePath.startsWith(`${route}/`),
    );
}
