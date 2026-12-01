import { signIn, type SignInOptions } from 'next-auth/react';

export type KeycloakSignInRequest = {
    callbackUrl?: string;
    /** UI locale, so Keycloak's login and registration pages match the platform language. */
    locale?: string;
    /** Open Keycloak's registration form instead of the login form. */
    register?: boolean;
};

/**
 * Authorization parameters for the platform's Keycloak realm: `ui_locales` selects the
 * page language and `prompt=create` (OpenID Connect "initiating user registration")
 * opens the registration form directly.
 */
export function getKeycloakAuthorizationParams({
    locale,
    register = false,
}: Pick<KeycloakSignInRequest, 'locale' | 'register'>): Record<string, string> {
    const params: Record<string, string> = {};

    if (locale) {
        params.ui_locales = locale;
    }
    if (register) {
        params.prompt = 'create';
    }

    return params;
}

export function signInWithKeycloak({
    callbackUrl,
    locale,
    register = false,
}: KeycloakSignInRequest = {}) {
    const options: SignInOptions | undefined = callbackUrl ? { callbackUrl } : undefined;

    return signIn('keycloak', options, getKeycloakAuthorizationParams({ locale, register }));
}
