import { SUPPORTED_LOCALES, type Locale } from '@/lib/types';

const LOCALE_PREFIXES = new Set<Locale>(SUPPORTED_LOCALES);

export type HeaderNavigationHref =
    | '/problems'
    | '/competitions'
    | '/leaderboard'
    | '/articles'
    | '/roadmap'
    | '/theory'
    | '/institutions'
    | '/countries'
    | '/achievements';

export type HeaderNavigationGroups = {
    primary: HeaderNavigationHref[];
    directory: HeaderNavigationHref[];
    mobile: HeaderNavigationHref[];
};

/**
 * Keep practice and learning destinations visible while reserving the directory for
 * supporting pages. Competition mode closes practice only for the callers it restricts,
 * normally the participants of its rounds (task Q-07), and `isAnyCompetitionOngoing` is
 * true only for them: for them the closed routes leave the navigation entirely instead
 * of redirecting.
 */
export function getHeaderNavigationGroups(
    isAnyCompetitionOngoing: boolean,
): HeaderNavigationGroups {
    // Articles hold tutorials and editorials, which the backend closes for them too.
    const primary: HeaderNavigationHref[] = isAnyCompetitionOngoing
        ? ['/competitions', '/leaderboard']
        : ['/problems', '/roadmap', '/competitions', '/articles', '/leaderboard'];
    // The theory trainer is practice too, so it leaves with the practice routes.
    const directory: HeaderNavigationHref[] = isAnyCompetitionOngoing
        ? ['/institutions', '/countries', '/achievements']
        : ['/theory', '/institutions', '/countries', '/achievements'];

    return {
        primary,
        directory,
        mobile: [...primary, ...directory],
    };
}

export function normalizeHeaderPath(pathname: string): string {
    const pathnameOnly = pathname.split(/[?#]/, 1)[0] || '/';
    const segments = pathnameOnly.split('/').filter(Boolean);

    if (segments[0] && LOCALE_PREFIXES.has(segments[0] as Locale)) {
        segments.shift();
    }

    return segments.length > 0 ? `/${segments.join('/')}` : '/';
}

/** Treat locale-prefixed detail and tab routes as part of their parent destination. */
export function isHeaderRouteActive(pathname: string, href: string): boolean {
    const normalizedPathname = normalizeHeaderPath(pathname);
    const normalizedHref = normalizeHeaderPath(href);

    if (normalizedHref === '/') {
        return normalizedPathname === '/';
    }

    return (
        normalizedPathname === normalizedHref || normalizedPathname.startsWith(`${normalizedHref}/`)
    );
}
