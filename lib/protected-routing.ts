import { DEFAULT_LOCALE, type Locale, SUPPORTED_LOCALES } from '@/lib/types';

export type ProtectedRouteContext = {
    locale: Locale;
    pathname: string;
    routePath: string;
};

/** Parse only the pathname used by route gates; query/hash text is never authoritative. */
export function getProtectedRouteContext(url: string): ProtectedRouteContext {
    let pathname = '/';

    try {
        pathname = new URL(url, 'http://localhost').pathname || '/';
    } catch {
        // A malformed internal header gets the strictest, default-route treatment.
    }

    const segments = pathname.split('/').filter(Boolean);
    const firstSegment = segments[0];
    const locale = SUPPORTED_LOCALES.includes(firstSegment as Locale)
        ? (firstSegment as Locale)
        : DEFAULT_LOCALE;
    const routeSegments = locale === firstSegment ? segments.slice(1) : segments;
    const routePath = routeSegments.length > 0 ? `/${routeSegments.join('/')}` : '/';

    return { locale, pathname, routePath };
}

/** Only competition and problem pages are private test sessions. */
export function isAdminTestPage(pathname: string, testAccess?: boolean): boolean {
    return (
        testAccess === true &&
        /^\/(problems|competitions)(?:\/|$)/.test(getProtectedRouteContext(pathname).routePath)
    );
}

export function isProtectedGateAllowlisted(routePath: string): boolean {
    return (
        routePath === '/logout' ||
        routePath === '/login' ||
        routePath === '/error' ||
        routePath === '/admin-preview' ||
        routePath.startsWith('/admin-preview/') ||
        routePath === '/api' ||
        routePath.startsWith('/api/')
    );
}

export function isProfileConfirmationRoute(routePath: string): boolean {
    return routePath === '/profile/confirm';
}

/**
 * The pages competition mode closes for a caller it restricts, who is sent to the
 * competitions page instead. Articles are tutorials and editorials, which the backend
 * closes for them as well (task Q-07).
 */
export function isCompetitionRestrictedRoute(routePath: string): boolean {
    return (
        routePath === '/problems' ||
        routePath === '/roadmap' ||
        routePath.startsWith('/roadmap/') ||
        routePath === '/problem-sets' ||
        routePath.startsWith('/problem-sets/') ||
        routePath === '/articles' ||
        routePath.startsWith('/articles/')
    );
}

export function buildLocalePath(path: string, locale: Locale): string {
    const normalizedPath = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
    return `/${locale}${normalizedPath}`;
}

/** Next.js adds this to client-navigation requests; it must not end up in a return URL. */
const INTERNAL_SEARCH_PARAMS = ['_rsc'];

/**
 * Profile confirmation that sends the student back to the page they were on, e.g. the
 * problem they wanted to submit to. The confirmation page re-validates the return path
 * (same origin, no confirmation loop) before using it.
 */
export function buildProfileConfirmationPath(url: string, locale: Locale): string {
    const confirmationPath = buildLocalePath('/profile/confirm', locale);
    let returnPath: string;

    try {
        const parsed = new URL(url, 'http://localhost');
        INTERNAL_SEARCH_PARAMS.forEach((param) => parsed.searchParams.delete(param));
        returnPath = `${parsed.pathname}${parsed.search}`;
    } catch {
        return confirmationPath;
    }

    const { routePath } = getProtectedRouteContext(returnPath);
    if (routePath === '/' || isProfileConfirmationRoute(routePath)) {
        return confirmationPath;
    }

    return `${confirmationPath}?callbackUrl=${encodeURIComponent(returnPath)}`;
}
