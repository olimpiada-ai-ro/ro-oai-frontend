import { describe, expect, it } from 'vitest';

import { notificationHref } from '@/lib/notification-links';

const base = { relatedEntityType: null, relatedEntityId: null, link: null };

describe('notificationHref', () => {
    it('follows a link within the site', () => {
        expect(notificationHref({ ...base, link: '/competitions/7?tab=editorial' })).toBe(
            '/competitions/7?tab=editorial',
        );
        expect(notificationHref({ ...base, link: '/' })).toBe('/');
    });

    it('ignores links that leave the site', () => {
        for (const link of [
            '//evil.example',
            'https://evil.example',
            '/\\evil.example',
            'javascript:alert(1)',
        ]) {
            expect(notificationHref({ ...base, link })).toBeNull();
        }
    });

    it('falls back to the page of the related entity', () => {
        expect(
            notificationHref({ ...base, relatedEntityType: 'PROBLEM', relatedEntityId: 3 }),
        ).toBe('/problems/3');
        expect(
            notificationHref({
                ...base,
                link: 'https://x.example',
                relatedEntityType: 'COMPETITION',
                relatedEntityId: 5,
            }),
        ).toBe('/competitions/5');
        expect(notificationHref({ ...base, relatedEntityType: 'ACHIEVEMENT' })).toBe(
            '/achievements',
        );
        expect(notificationHref(base)).toBeNull();
    });
});
