import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/lib/auth', () => ({ getSession: async () => ({ user: {} }) }));
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: unknown, page: unknown) => page }));
vi.mock('@/lib/classes', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/classes')>()),
    fetchClass: async () => ({
        summary: {
            id: 12,
            name: 'Clasa a X-a B',
            description: 'Ce facem marți?',
            role: 'STUDENT',
            teacherName: 'Maria',
            memberCount: 24,
            openAssignments: 0,
            createdAt: '2026-12-01T10:00:00Z',
        },
        joinLinkActive: null,
        assignments: [],
        students: null,
        leaderboard: [],
        season: '2026-2027',
    }),
}));
// Server components of their own: a test cannot draw them inside the page.
vi.mock('@/components/classes/class-assignments-student', () => ({
    ClassAssignmentsStudent: () => null,
}));
vi.mock('@/components/classes/class-leaderboard', () => ({ ClassLeaderboard: () => null }));

import ClassPage from './page';

describe('the page of a class on the Arabic site', () => {
    afterEach(cleanup);

    it('shows what the teacher wrote about it in the direction of its own words', async () => {
        renderOnArabicPage(
            await ClassPage({ params: Promise.resolve({ locale: 'ar', id: '12' }) }),
        );
        expect(directionOf('Ce facem marți?')).toBe('ltr');
    });
});
