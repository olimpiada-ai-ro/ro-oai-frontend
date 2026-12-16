import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('@/hooks/use-locale', () => ({ useLocale: () => ({ locale: 'ar' }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/lib/api', () => ({
    cancelMembershipRequest: vi.fn(),
    getMyMembershipRequests: async () => [
        {
            id: 1,
            userId: 'user-1',
            userName: 'ana',
            institution: {
                id: 2053,
                name: 'Colegiul Național „Tudor Vianu”',
                type: 'LICEU',
                county: { id: 41, name: 'Sector 1', code: 'S1' },
                country: { code: 'RO', name: 'Romania', flagEmoji: '🇷🇴' },
                memberCount: 1065,
                moderators: [],
            },
            status: 'DECLINED',
            requestedAt: '2026-12-01T10:00:00Z',
            processedAt: '2026-12-02T10:00:00Z',
            notes: 'În ce clasă ești?',
            processedBy: 'user-9',
            processedByUsername: 'moderator_',
        },
    ],
}));

import { MyRequestsView } from '@/components/my-requests-view';

afterEach(cleanup);

it('shows what a moderator wrote in the direction of their words', async () => {
    renderOnArabicPage(<MyRequestsView />);
    await screen.findByText('În ce clasă ești?');
    expect(directionOf('În ce clasă ești?')).toBe('ltr');
    // And who answered, set apart from the Arabic words around.
    expect(directionOf('moderator_')).toBe('auto');
});
