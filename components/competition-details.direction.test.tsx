import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('next/navigation', () => ({
    usePathname: () => '/ar/competitions/38',
    useSearchParams: () => new URLSearchParams(),
    useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'unauthenticated' }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/components/disqualification-notification-provider', () => ({
    useDisqualificationNotifications: () => ({}),
}));
vi.mock('@/hooks/use-round-rating-changes', () => ({ useRoundRatingChanges: () => ({}) }));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackCompetition: vi.fn() }),
}));
vi.mock('@/hooks/use-locale', () => ({ useLocale: () => ({ locale: 'ar' }) }));

import { CompetitionDetails } from '@/components/competition-details';

describe('the page of a round without an Arabic translation on the Arabic site', () => {
    afterEach(cleanup);

    it('runs its name and the name of its series from left to right', () => {
        renderOnArabicPage(
            <CompetitionDetails
                competition={{
                    id: 38,
                    name: 'Winter-Warmup (second round)',
                    competitionType: 'CASUAL',
                    joined: false,
                    rules: '',
                    description: '',
                    showAwardRank: false,
                    submissionSelectionNotAcknowledged: false,
                    submissionSelectionRequiredCount: 0,
                    problems: [],
                    startTime: '2026-12-14T10:00:00Z',
                    endTime: '2099-12-21T10:00:00Z',
                    parentSeries: { id: 8, name: 'IOAI (2026)', mode: 'MULTI_ROUND' },
                }}
                leaderboard={{ partialLeaderboard: [], completeLeaderboard: null }}
            />,
        );
        expect(directionOf('Winter-Warmup (second round)')).toBe('ltr');
        // In the Arabic sentence that leads back to the series.
        expect(document.body.textContent).toContain(setApart('IOAI (2026)'));
    });
});
