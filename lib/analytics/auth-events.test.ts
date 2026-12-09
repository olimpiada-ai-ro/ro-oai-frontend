import { describe, expect, it } from 'vitest';

import {
    AUTH_EVENT_SESSION_KEY,
    SEEN_USERS_STORAGE_KEY,
    SIGN_UP_WINDOW_MS,
    takeAuthEvent,
} from './auth-events';

function memoryStorage(initial: Record<string, string> = {}) {
    const values = new Map(Object.entries(initial));
    return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
    };
}

const NOW = Date.parse('2026-12-09T10:00:00Z');

describe('takeAuthEvent', () => {
    it('reports a sign-up for an account created within the last day', () => {
        const localStorage = memoryStorage();
        const sessionStorage = memoryStorage();

        expect(
            takeAuthEvent('user-1', '2026-12-09T09:55:00Z', {
                now: NOW,
                localStorage,
                sessionStorage,
            }),
        ).toBe('sign_up');
        expect(JSON.parse(localStorage.getItem(SEEN_USERS_STORAGE_KEY)!)).toEqual(['user-1']);
        expect(sessionStorage.getItem(AUTH_EVENT_SESSION_KEY)).toBe('user-1');
    });

    it('reports a login, not a sign-up, for an old account on a new device', () => {
        expect(
            takeAuthEvent('user-1', '2026-03-01T08:00:00Z', {
                now: NOW,
                localStorage: memoryStorage(),
                sessionStorage: memoryStorage(),
            }),
        ).toBe('login');
    });

    it('reports a login when the account is new but this browser already reported it', () => {
        expect(
            takeAuthEvent('user-1', '2026-12-09T09:55:00Z', {
                now: NOW,
                localStorage: memoryStorage({ [SEEN_USERS_STORAGE_KEY]: '["user-1"]' }),
                sessionStorage: memoryStorage(),
            }),
        ).toBe('login');
    });

    it('reports nothing more in the same browser session', () => {
        const localStorage = memoryStorage();
        const sessionStorage = memoryStorage();
        const options = { now: NOW, localStorage, sessionStorage };

        expect(takeAuthEvent('user-1', '2026-03-01T08:00:00Z', options)).toBe('login');
        expect(takeAuthEvent('user-1', '2026-03-01T08:00:00Z', options)).toBeNull();
        // Another account in the same session is its own login.
        expect(takeAuthEvent('user-2', '2026-03-01T08:00:00Z', options)).toBe('login');
    });

    it('treats a missing, invalid or too old join date as a login', () => {
        const fresh = () => ({
            now: NOW,
            localStorage: memoryStorage(),
            sessionStorage: memoryStorage(),
        });

        expect(takeAuthEvent('user-1', null, fresh())).toBe('login');
        expect(takeAuthEvent('user-1', 'not a date', fresh())).toBe('login');
        expect(takeAuthEvent('user-1', new Date(NOW - SIGN_UP_WINDOW_MS - 1000), fresh())).toBe(
            'login',
        );
        expect(takeAuthEvent('user-1', new Date(NOW - SIGN_UP_WINDOW_MS + 1000), fresh())).toBe(
            'sign_up',
        );
    });

    it('survives a corrupted list of seen accounts', () => {
        expect(
            takeAuthEvent('user-1', '2026-12-09T09:55:00Z', {
                now: NOW,
                localStorage: memoryStorage({ [SEEN_USERS_STORAGE_KEY]: '{not json' }),
                sessionStorage: memoryStorage(),
            }),
        ).toBe('sign_up');
    });

    it('reports nothing when storage is blocked, since it could not be limited to once', () => {
        const blocked = {
            getItem: () => {
                throw new Error('blocked');
            },
            setItem: () => {
                throw new Error('blocked');
            },
        };

        expect(
            takeAuthEvent('user-1', '2026-12-09T09:55:00Z', {
                now: NOW,
                localStorage: blocked,
                sessionStorage: blocked,
            }),
        ).toBeNull();
    });

    it('reports nothing without an account id', () => {
        expect(takeAuthEvent('', '2026-12-09T09:55:00Z', { now: NOW })).toBeNull();
    });
});
