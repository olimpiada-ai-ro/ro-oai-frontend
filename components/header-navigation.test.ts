import { describe, expect, it } from 'vitest';

import {
    getHeaderNavigationGroups,
    isHeaderRouteActive,
    normalizeHeaderPath,
} from '@/components/header-navigation';

describe('header navigation routing', () => {
    it.each([
        ['/ro/problems', '/problems'],
        ['/en/problems/42', '/problems/42'],
        ['/ar/leaderboard?tab=institutions', '/leaderboard'],
        ['/he/achievements/#progress', '/achievements'],
        ['/ro', '/'],
    ])('normalizes %s to %s', (pathname, expected) => {
        expect(normalizeHeaderPath(pathname)).toBe(expected);
    });

    it('matches exact destinations and their nested detail routes', () => {
        expect(isHeaderRouteActive('/ro/problems', '/problems')).toBe(true);
        expect(isHeaderRouteActive('/ro/problems/42/submissions', '/problems')).toBe(true);
    });

    it('does not match destinations that merely share a text prefix', () => {
        expect(isHeaderRouteActive('/ro/problems-archive', '/problems')).toBe(false);
    });

    it('only marks the logo current on the localized homepage', () => {
        expect(isHeaderRouteActive('/ro', '/')).toBe(true);
        expect(isHeaderRouteActive('/ro/problems', '/')).toBe(false);
    });

    it('promotes practice, learning and leaderboard into primary navigation', () => {
        const groups = getHeaderNavigationGroups(false);

        expect(groups.primary).toEqual([
            '/problems',
            '/roadmap',
            '/competitions',
            '/articles',
            '/leaderboard',
        ]);
        expect(groups.directory).toEqual([
            '/theory',
            '/institutions',
            '/countries',
            '/achievements',
        ]);
        expect(groups.mobile.filter((href) => href === '/leaderboard')).toHaveLength(1);
        expect(groups.mobile.filter((href) => href === '/roadmap')).toHaveLength(1);
    });

    it('hides what competition mode closes for a participant of its rounds', () => {
        const groups = getHeaderNavigationGroups(true);

        expect(groups.primary).toEqual(['/competitions', '/leaderboard']);
        expect(groups.mobile).not.toContain('/problems');
        expect(groups.mobile).not.toContain('/roadmap');
        // Articles are tutorials and editorials: closed for them as well (task Q-07).
        expect(groups.mobile).not.toContain('/articles');
        // The theory trainer is practice too.
        expect(groups.directory).toEqual(['/institutions', '/countries', '/achievements']);
        expect(groups.mobile).not.toContain('/theory');
    });
});
