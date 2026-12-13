import { describe, expect, it } from 'vitest';

import {
    buildLocalePath,
    buildProfileConfirmationPath,
    getProtectedRouteContext,
    isAdminTestPage,
    isCompetitionRestrictedRoute,
    isProfileConfirmationRoute,
    isProtectedGateAllowlisted,
} from '@/lib/protected-routing';

describe('profile confirmation return path', () => {
    it('brings the student back to the problem they were viewing', () => {
        expect(
            buildProfileConfirmationPath(
                'https://platform.example/ro/problems/364?tab=submit',
                'ro',
            ),
        ).toBe('/ro/profile/confirm?callbackUrl=%2Fro%2Fproblems%2F364%3Ftab%3Dsubmit');
    });

    it('drops the internal client-navigation parameter', () => {
        expect(
            buildProfileConfirmationPath(
                'https://platform.example/en/problems/7?_rsc=abc123',
                'en',
            ),
        ).toBe('/en/profile/confirm?callbackUrl=%2Fen%2Fproblems%2F7');
    });

    it.each([
        ['https://platform.example/ro', 'ro'],
        ['https://platform.example/ro/profile/confirm?callbackUrl=%2Fro', 'ro'],
        ['', 'en'],
    ] as const)('needs no return path for "%s"', (url, locale) => {
        expect(buildProfileConfirmationPath(url, locale)).toBe(`/${locale}/profile/confirm`);
    });
});

describe('protected route parsing', () => {
    it('suppresses tracking for privileged competition and problem pages only', () => {
        expect(isAdminTestPage('/ro/problems/23', true)).toBe(true);
        expect(isAdminTestPage('/en/competitions/25?tab=problems', true)).toBe(true);
        expect(isAdminTestPage('/ro/problems/23', false)).toBe(false);
        expect(isAdminTestPage('/ro/competitions/25')).toBe(false);
        expect(isAdminTestPage('/en/profile?next=/problems/23', true)).toBe(false);
    });

    it('uses the locale-stripped pathname and ignores query text', () => {
        const context = getProtectedRouteContext(
            'https://platform.example/ro/problems?returnTo=%2Flogin',
        );

        expect(context.locale).toBe('ro');
        expect(context.routePath).toBe('/problems');
        expect(isProtectedGateAllowlisted(context.routePath)).toBe(false);
        expect(isCompetitionRestrictedRoute(context.routePath)).toBe(true);
    });

    it.each(['/problem-sets', '/problem-sets/primele-10'])(
        'restricts the practice route %s during competition mode',
        (routePath) => {
            expect(isCompetitionRestrictedRoute(routePath)).toBe(true);
        },
    );

    it.each(['/articles', '/articles/cum-citesc-un-csv'])(
        'restricts %s, where the tutorials and editorials are (Q-07)',
        (routePath) => {
            expect(isCompetitionRestrictedRoute(routePath)).toBe(true);
        },
    );

    it.each(['/competitions', '/competitions/17', '/problems/203', '/writing', '/articles-2026'])(
        'leaves %s open for a restricted participant',
        (routePath) => {
            expect(isCompetitionRestrictedRoute(routePath)).toBe(false);
        },
    );

    it('does not mistake a query value for the profile confirmation route', () => {
        const { routePath } = getProtectedRouteContext(
            'https://platform.example/en/profile/alex?next=/profile/confirm',
        );

        expect(routePath).toBe('/profile/alex');
        expect(isProfileConfirmationRoute(routePath)).toBe(false);
    });

    it.each([
        '/login',
        '/logout',
        '/error',
        '/api',
        '/api/auth/session',
        '/admin-preview',
        '/admin-preview/articles/42',
        '/admin-preview/article-reviews/99',
    ])('allowlists only the intended route: %s', (routePath) => {
        expect(isProtectedGateAllowlisted(routePath)).toBe(true);
    });

    it.each([
        '/login-help',
        '/profile/login-history',
        '/problems?next=/logout',
        '/admin-previewer/articles/42',
    ])('does not allowlist lookalike text: %s', (routePath) => {
        expect(isProtectedGateAllowlisted(routePath)).toBe(false);
    });

    it('keeps every redirect explicitly locale-prefixed', () => {
        expect(buildLocalePath('/profile/confirm', 'ro')).toBe('/ro/profile/confirm');
        expect(buildLocalePath('/', 'en')).toBe('/en');
    });
});
