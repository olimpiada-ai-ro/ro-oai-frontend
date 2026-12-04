/** What an unsubscribe link turns off (task S-25). Mirrors `UnsubscribeTopic`. */
export type UnsubscribeTopic = 'DIGEST' | 'GENERAL' | 'OLYMPIAD' | 'RECAP' | 'ALL';

/** RECAP is the email after a round the participant took part in (task R-06). */
const TOPICS: readonly UnsubscribeTopic[] = ['DIGEST', 'GENERAL', 'OLYMPIAD', 'RECAP', 'ALL'];

/**
 * The topic an unsubscribe link is for, read from its token only to word the question;
 * the backend checks the signature.
 */
export function unsubscribeTopic(token: string): UnsubscribeTopic | null {
    const payload = token.split('.')[0];
    if (!payload || !/^[A-Za-z0-9_-]+$/.test(payload)) return null;
    try {
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const text = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
        const topic = text.split('\n')[1];
        return (TOPICS as readonly string[]).includes(topic) ? (topic as UnsubscribeTopic) : null;
    } catch {
        return null;
    }
}

export type UnsubscribeOutcome = 'done' | 'invalid' | 'error';

/** Applies an unsubscribe link: the backend changes nothing on a GET. */
export async function confirmUnsubscribe(token: string): Promise<UnsubscribeOutcome> {
    try {
        const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/public/unsubscribe?token=${encodeURIComponent(token)}`,
            { method: 'POST', cache: 'no-store' },
        );
        if (res.ok) return 'done';
        return res.status === 400 ? 'invalid' : 'error';
    } catch {
        return 'error';
    }
}
