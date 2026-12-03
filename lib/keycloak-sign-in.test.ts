import { beforeEach, describe, expect, it, vi } from 'vitest';

const signIn = vi.fn();

vi.mock('next-auth/react', () => ({
    signIn: (...args: unknown[]) => signIn(...args),
}));

import { getKeycloakAuthorizationParams, signInWithKeycloak } from '@/lib/keycloak-sign-in';

describe('Keycloak sign-in parameters', () => {
    beforeEach(() => {
        signIn.mockReset();
    });

    it('asks Keycloak for the platform language', () => {
        expect(getKeycloakAuthorizationParams({ locale: 'ro' })).toEqual({ ui_locales: 'ro' });
    });

    it('opens the registration form when creating an account', () => {
        expect(getKeycloakAuthorizationParams({ locale: 'en', register: true })).toEqual({
            ui_locales: 'en',
            prompt: 'create',
        });
    });

    it('sends no extra parameters when nothing is requested', () => {
        expect(getKeycloakAuthorizationParams({})).toEqual({});
    });

    it('keeps the current page as the callback unless one is given', () => {
        signInWithKeycloak({ locale: 'ro' });
        expect(signIn).toHaveBeenLastCalledWith('keycloak', undefined, { ui_locales: 'ro' });

        signInWithKeycloak({ callbackUrl: '/ro/problems/364', locale: 'ro', register: true });
        expect(signIn).toHaveBeenLastCalledWith(
            'keycloak',
            { callbackUrl: '/ro/problems/364' },
            { ui_locales: 'ro', prompt: 'create' },
        );
    });
});
