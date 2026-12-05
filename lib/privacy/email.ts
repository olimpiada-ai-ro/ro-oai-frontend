/**
 * Email privacy helpers.
 *
 * Another user's email is shown only when the API returns one, which happens only after
 * that user turned it on in their settings. Names, usernames and author lines never carry
 * an email: the backend already replaces them, and these helpers keep the frontend from
 * rendering one if an older response or cached page still holds it.
 */

/** RFC 5321 limit for an address that can receive mail; the backend uses the same. */
export const PUBLIC_EMAIL_MAX_LENGTH = 254;

/** Shown for an author when no safe name is left (same word as the backend). */
export const NEUTRAL_AUTHOR_NAME = 'Participant';

const EMAIL_IN_TEXT = /[<([]?\s*[^\s@<>()[\],;:"']+@[^\s@<>()[\],;:"']+\s*[>)\]]?/g;

const CONTACT_EMAIL =
    /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,63}$/;

/** Names and usernames never contain `@`, so any value that does is treated as an email. */
export function looksLikeEmail(value: string | null | undefined): boolean {
    return typeof value === 'string' && value.includes('@');
}

/**
 * Removes email-shaped words from a display string such as a legacy author line.
 * Returns `fallback` when nothing else is left.
 */
export function withoutEmail(value: string | null | undefined, fallback = ''): string {
    if (typeof value !== 'string') return fallback;
    if (!looksLikeEmail(value)) return value;
    const cleaned = value
        .replace(EMAIL_IN_TEXT, ' ')
        .replace(/@/g, ' ')
        .replace(/\s*,(\s*,)+/g, ',')
        .replace(/^[\s,;]+|[\s,;]+$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    return cleaned || fallback;
}

/** A name part that may be shown, or '' when it holds an email. */
export function safeNamePart(value: string | null | undefined): string {
    return looksLikeEmail(value) ? '' : (value ?? '');
}

/** Format check for the contact address a user chooses to show on their profile. */
export function isValidContactEmail(value: string | null | undefined): boolean {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return (
        trimmed.length > 0 &&
        trimmed.length <= PUBLIC_EMAIL_MAX_LENGTH &&
        CONTACT_EMAIL.test(trimmed)
    );
}
