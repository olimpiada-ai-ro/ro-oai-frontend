import type en from '@/locales/en.json';

/** A top-level key of the message files, such as "problems". */
export type MessageNamespace = keyof typeof en;

/**
 * The namespaces that the locale layout's own client components use: the header, footer and
 * menus, notifications, onboarding, and the error and not-found pages. They are sent with every
 * page; a page or nested layout adds its own with withMessages() (Q-11).
 *
 * lib/message-namespaces.test.ts keeps this list equal to what those components use.
 */
export const SHARED_NAMESPACES = [
    'achievements',
    'antiCheat',
    'common',
    'consent',
    'countries',
    'errors',
    'footer',
    'header',
    'institutions',
    'level',
    'navigation',
    'notifications',
    'onboarding',
    'profileCompletion',
    'settings',
    'siteSwitcher',
    'submissionDetails',
    'submissionStatus',
] as const satisfies readonly MessageNamespace[];

/** The given namespaces of a set of messages. */
export function pickMessages<Messages extends Record<string, unknown>>(
    messages: Messages,
    namespaces: readonly string[],
): Partial<Messages> {
    const picked: Partial<Messages> = {};
    for (const namespace of namespaces) {
        if (namespace in messages) {
            picked[namespace as keyof Messages] = messages[namespace as keyof Messages];
        }
    }
    return picked;
}
