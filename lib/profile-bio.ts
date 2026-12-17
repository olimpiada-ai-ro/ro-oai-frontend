import { cutAt, toOneLine } from '@/lib/profile-text';

/** One short line (R-12), as the backend keeps it. */
export const PROFILE_BIO_MAX_LENGTH = 160;

/**
 * Keep profile biographies safe to render even when they were stored before the
 * server-side limits existed: on one line, at most PROFILE_BIO_MAX_LENGTH characters,
 * and without a dangling high surrogate when the limit falls in the middle of an emoji.
 */
export function limitProfileBio(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    return cutAt(toOneLine(value), PROFILE_BIO_MAX_LENGTH);
}
