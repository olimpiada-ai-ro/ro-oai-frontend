import { afterEach, describe, expect, it, vi } from 'vitest';

import { confirmUnsubscribe, unsubscribeTopic } from '@/lib/unsubscribe';

function token(payload: string): string {
    return `${btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.c2lnbmF0dXJl`;
}

describe('unsubscribeTopic', () => {
    it('reads the topic from the token', () => {
        expect(unsubscribeTopic(token('user-1\nDIGEST\n1830000000'))).toBe('DIGEST');
        expect(unsubscribeTopic(token('user-1\nALL\n1830000000'))).toBe('ALL');
    });

    it('knows the recap email after a round (R-06)', () => {
        expect(unsubscribeTopic(token('user-1\nRECAP\n1830000000'))).toBe('RECAP');
    });

    it('is null for anything else', () => {
        expect(unsubscribeTopic('')).toBeNull();
        expect(unsubscribeTopic('not base64!.sig')).toBeNull();
        expect(unsubscribeTopic(token('user-1\nEVERYTHING\n1'))).toBeNull();
    });
});

describe('confirmUnsubscribe', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('posts the token and reports the outcome', async () => {
        process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.test';
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(new Response('{}', { status: 200 }))
            .mockResolvedValueOnce(new Response('{}', { status: 400 }))
            .mockResolvedValueOnce(new Response('', { status: 503 }))
            .mockRejectedValueOnce(new TypeError('offline'));
        vi.stubGlobal('fetch', fetchMock);

        expect(await confirmUnsubscribe('a.b')).toBe('done');
        expect(fetchMock).toHaveBeenCalledWith(
            'https://api.example.test/public/unsubscribe?token=a.b',
            expect.objectContaining({ method: 'POST' }),
        );
        expect(await confirmUnsubscribe('a.b')).toBe('invalid');
        expect(await confirmUnsubscribe('a.b')).toBe('error');
        expect(await confirmUnsubscribe('a.b')).toBe('error');
    });
});
