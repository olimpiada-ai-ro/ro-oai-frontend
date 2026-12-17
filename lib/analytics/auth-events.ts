/**
 * Which authentication event, if any, to report for a signed-in visitor.
 *
 * The app only knows that a session exists, not that the visitor has just signed in, so
 * the event is decided once per browser session:
 * - `sign_up` when the account was created within the last day and this browser has not
 *   reported it yet;
 * - `login` otherwise.
 *
 * Before, `sign_up` meant "first time this browser sees the account", so every account
 * opened on a second device counted as a new registration, and `login` was sent again on
 * every full page load.
 */

import { AnalyticsEvents } from './events';

export type AuthEventName = typeof AnalyticsEvents.SIGN_UP | typeof AnalyticsEvents.LOGIN;

/** Accounts this browser has already reported (kept from the earlier implementation). */
export const SEEN_USERS_STORAGE_KEY = 'mlcompete_seen_users';
/** The account whose event was reported in this browser session. */
export const AUTH_EVENT_SESSION_KEY = 'mlcompete_auth_event_user';
/** How long after registration a first visit still counts as the sign-up. */
export const SIGN_UP_WINDOW_MS = 24 * 60 * 60 * 1000;

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function readSeenUsers(storage: KeyValueStorage): string[] {
    try {
        const parsed: unknown = JSON.parse(storage.getItem(SEEN_USERS_STORAGE_KEY) || '[]');
        return Array.isArray(parsed)
            ? parsed.filter((entry): entry is string => typeof entry === 'string')
            : [];
    } catch {
        return [];
    }
}

/**
 * Decide the event for this visit and remember that it was reported.
 *
 * @param userId the account id
 * @param joinDate when the account was created (ISO string or Date), if known
 * @returns the event to send, or null when this browser session already sent one or
 * storage is not available (the event could then not be limited to once)
 */
export function takeAuthEvent(
    userId: string,
    joinDate: string | Date | null | undefined,
    options: {
        now?: number;
        localStorage?: KeyValueStorage;
        sessionStorage?: KeyValueStorage;
    } = {},
): AuthEventName | null {
    if (!userId) return null;

    try {
        const local = options.localStorage ?? window.localStorage;
        const session = options.sessionStorage ?? window.sessionStorage;
        const now = options.now ?? Date.now();

        if (session.getItem(AUTH_EVENT_SESSION_KEY) === userId) return null;

        const seenUsers = readSeenUsers(local);
        const seen = seenUsers.includes(userId);
        const joinedAt = joinDate ? new Date(joinDate).getTime() : Number.NaN;
        const age = now - joinedAt;
        // A clock a little ahead of the server's must not hide a registration.
        const justJoined = Number.isFinite(age) && age < SIGN_UP_WINDOW_MS && age > -60 * 60 * 1000;

        session.setItem(AUTH_EVENT_SESSION_KEY, userId);
        if (!seen) {
            local.setItem(SEEN_USERS_STORAGE_KEY, JSON.stringify([...seenUsers, userId]));
        }

        return !seen && justJoined ? AnalyticsEvents.SIGN_UP : AnalyticsEvents.LOGIN;
    } catch {
        return null;
    }
}
