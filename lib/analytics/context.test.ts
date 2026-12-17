import { afterEach, describe, expect, it } from 'vitest';

import {
    getContentGroup,
    getEventContext,
    getPageTemplate,
    resetEventContext,
    setEventContext,
} from './context';

describe('getPageTemplate', () => {
    it('drops the locale and names every changing part', () => {
        expect(getPageTemplate('/ro/problems/77', { locale: 'ro', id: '77' })).toBe(
            '/problems/[id]',
        );
        expect(getPageTemplate('/en/profile/ana.pop', { locale: 'en', id: 'ana.pop' })).toBe(
            '/profile/[id]',
        );
        expect(
            getPageTemplate('/ro/countries/RO/counties/12', { locale: 'ro', code: 'RO', id: '12' }),
        ).toBe('/countries/[code]/counties/[id]');
    });

    it('is the same for every page of a kind', () => {
        const a = getPageTemplate('/ro/problems/77', { locale: 'ro', id: '77' });
        const b = getPageTemplate('/de/problems/318', { locale: 'de', id: '318' });
        expect(a).toBe(b);
    });

    it('leaves fixed parts as they are', () => {
        expect(getPageTemplate('/ro', { locale: 'ro' })).toBe('/');
        expect(getPageTemplate('/ro/problems', { locale: 'ro' })).toBe('/problems');
        expect(
            getPageTemplate('/ro/roadmap/modules/regresie', { locale: 'ro', slug: 'regresie' }),
        ).toBe('/roadmap/modules/[slug]');
    });

    it('gets both names right when two parts have the same value', () => {
        expect(
            getPageTemplate('/ro/countries/ro/counties/ro', { locale: 'ro', code: 'ro', id: 'ro' }),
        ).toBe('/countries/[code]/counties/[id]');
    });

    it('does not mistake the section for the changing part that has the same name', () => {
        // A user called "profile", a problem page whose id reads like the section.
        expect(getPageTemplate('/ro/profile/profile', { locale: 'ro', id: 'profile' })).toBe(
            '/profile/[id]',
        );
        expect(getPageTemplate('/ro/problems/problems', { locale: 'ro', id: 'problems' })).toBe(
            '/problems/[id]',
        );
        // A username that is also a language code.
        expect(getPageTemplate('/ro/profile/ro', { locale: 'ro', id: 'ro' })).toBe('/profile/[id]');
    });

    it('reads encoded parts and catch-all parts', () => {
        expect(
            getPageTemplate('/ro/authors/%C8%99tefan-br%C3%A2nz%C4%83', {
                locale: 'ro',
                slug: 'ștefan-brânză',
            }),
        ).toBe('/authors/[slug]');
        expect(getPageTemplate('/ro/docs/a/b/c', { locale: 'ro', path: ['a', 'b', 'c'] })).toBe(
            '/docs/[...path]',
        );
    });

    it('works without parameters, as on a page outside every route', () => {
        expect(getPageTemplate('/', {})).toBe('/');
        expect(getPageTemplate('/ro/unknown/thing')).toBe('/ro/unknown/thing');
    });
});

describe('getContentGroup', () => {
    it('is the first part of the template, or home', () => {
        expect(getContentGroup('/')).toBe('home');
        expect(getContentGroup('/problems')).toBe('problems');
        expect(getContentGroup('/problems/[id]')).toBe('problems');
        expect(getContentGroup('/roadmap/modules/[slug]')).toBe('roadmap');
        expect(getContentGroup('/[slug]')).toBe('other');
    });
});

describe('the event context', () => {
    afterEach(() => resetEventContext());

    it('keeps what it was given and replaces only what is given again', () => {
        setEventContext({ pagePath: '/ro/problems/77', pageTemplate: '/problems/[id]' });
        setEventContext({ userId: 'user-1', isAuthenticated: true });
        setEventContext({ pagePath: '/ro/leaderboard', pageTemplate: '/leaderboard' });

        expect(getEventContext()).toEqual({
            pagePath: '/ro/leaderboard',
            pageTemplate: '/leaderboard',
            userId: 'user-1',
            isAuthenticated: true,
        });
    });

    it('removes a part that is set to undefined', () => {
        setEventContext({ userId: 'user-1', isAuthenticated: true });
        setEventContext({ userId: undefined, isAuthenticated: false });

        expect(getEventContext()).toEqual({ isAuthenticated: false });
        expect('userId' in getEventContext()).toBe(false);
    });

    it('hands out a copy', () => {
        setEventContext({ locale: 'ro' });
        getEventContext().locale = 'en';

        expect(getEventContext().locale).toBe('ro');
    });
});
