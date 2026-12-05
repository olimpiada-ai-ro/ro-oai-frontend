import { looksLikeEmail } from '@/lib/privacy/email';

/**
 * Splits the signed-in user's display name into the proposal's author first and last
 * name. The session name falls back to the sign-in username, which can be an email; an
 * email is never suggested as the public author name (SECURITY-AUDIT P-01).
 */
export function splitDisplayName(displayName?: string | null): [string, string] {
    if (looksLikeEmail(displayName)) return ['', ''];
    const parts = displayName?.trim().split(/\s+/).filter(Boolean) ?? [];
    return [parts[0] ?? '', parts.slice(1).join(' ')];
}
