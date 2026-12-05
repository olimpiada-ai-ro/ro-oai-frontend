import { signOut } from 'next-auth/react';
import { AnalyticsEvents } from '@/lib/analytics/events';
import { trackEventLater } from '@/lib/analytics/later';
import { buildKeycloakLogoutUrl } from '@/lib/keycloak-urls';
import { getLocaleHomePath, getSafeReturnPath } from '@/lib/safe-navigation';

/**
 * Logging out, which only ever starts in the browser. It is kept apart from `lib/auth.ts`,
 * the server's next-auth setup: a client component that imported from there pulled the
 * whole server side of next-auth (openid-client, jose and Node polyfills, about 240 KB
 * gzipped) into every page (Q-11).
 */

let logoutRequest: Promise<void> | null = null;

async function performLogout(returnTo?: string): Promise<void> {
    if (typeof window === 'undefined') {
        throw new Error('Logout can only be started in the browser.');
    }

    const issuer = process.env.NEXT_PUBLIC_KEYCLOAK_ISSUER;
    const clientId = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID;
    if (!issuer || !clientId) {
        throw new Error('The identity provider is not configured.');
    }

    const fallbackPath = getLocaleHomePath(window.location.pathname);
    const returnPath = getSafeReturnPath(returnTo, fallbackPath, window.location.origin);
    const postLogoutRedirect = new URL(returnPath, window.location.origin).toString();
    const logoutUrl = buildKeycloakLogoutUrl(issuer, clientId, postLogoutRedirect);

    // Build base event properties for GTM
    const baseEventProps = {
        timestamp: new Date().toISOString(),
        pagePath: window.location.pathname,
        isAuthenticated: true, // Still authenticated at this point
        method: 'keycloak',
    };

    // Track logout event via analytics tracker
    try {
        // Awaited: the page leaves for the identity provider right after.
        await trackEventLater({
            name: AnalyticsEvents.LOGOUT,
            properties: {
                timestamp: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error('[Analytics] Failed to track logout event:', error);
    }

    // Push to GTM dataLayer
    try {
        if (typeof window !== 'undefined' && window.dataLayer) {
            window.dataLayer.push({
                event: AnalyticsEvents.LOGOUT,
                category: 'authentication',
                ...baseEventProps,
            });
        }
    } catch (error) {
        console.error('[GTM] Failed to push logout event to dataLayer:', error);
    }

    // End NextAuth session but don't redirect yet
    await signOut({ redirect: false });

    // Then redirect user to Keycloak logout
    window.location.assign(logoutUrl.toString());
}

export function handleLogout(returnTo?: string): Promise<void> {
    if (logoutRequest) return logoutRequest;

    const request = performLogout(returnTo);
    logoutRequest = request;
    void request.catch(() => {
        if (logoutRequest === request) logoutRequest = null;
    });

    return request;
}

// ============================================================================
// Type Augmentation for Window
// ============================================================================

declare global {
    interface Window {
        dataLayer?: any[];
    }
}
