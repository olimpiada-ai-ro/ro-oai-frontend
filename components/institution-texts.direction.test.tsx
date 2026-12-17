import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type { Institution, MembershipRequest } from '@/lib/types';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/hooks/use-locale', () => ({ useLocale: () => ({ locale: 'ar' }) }));
vi.mock('@/hooks/use-debounce', () => ({ useDebounce: (value: string) => value }));
vi.mock('@/lib/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/api')>()),
    getCountries: async () => [],
    getCounties: async () => [],
    getInstitutions: async () => ({ content: [school], page: {} }),
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: vi.fn(), trackInstitution: vi.fn() }),
}));

import { InstitutionLeaderboardView } from '@/components/institution-leaderboard-view';
import { CurrentInstitutionDisplay } from '@/components/onboarding/current-institution-display';
import { InstitutionSearchSelect } from '@/components/onboarding/institution-search-select';
import { InstitutionSelectionStep } from '@/components/onboarding/institution-selection-step';

// A school's name is in the language of its country, and may begin or end with a mark.
const school: Institution = {
    id: 2053,
    name: 'Colegiul Național „Tudor Vianu” (București)',
    type: 'LICEU',
    county: { id: 41, name: 'Sector 1', code: 'S1' },
    country: { code: 'RO', name: 'Romania', flagEmoji: '🇷🇴' },
    memberCount: 1065,
    createdAt: new Date('2025-11-16T21:38:55Z'),
} as Institution;

describe('the names of schools on the Arabic site', () => {
    afterEach(cleanup);

    it('run in their own direction in the ranking of schools', () => {
        const others = ['Liceul Teoretic (Cluj)', 'Colegiul „Mihai Viteazul”'];
        renderOnArabicPage(
            <InstitutionLeaderboardView
                rankings={[school.name, ...others].map((name, index) => ({
                    rank: index + 1,
                    institution: { ...school, id: index + 1, name },
                    memberCount: 10,
                    totalScore: 10 - index,
                }))}
            />,
        );
        // In the first three, which a wide screen shows apart, and in the list of all.
        expect(directionOf(school.name)).toBe('auto');
    });

    it('run in their own direction while one chooses a school', async () => {
        const { unmount } = renderOnArabicPage(
            <CurrentInstitutionDisplay institution={school} onChangeInstitution={() => {}} />,
        );
        expect(directionOf(school.name)).toBe('auto');
        unmount();

        const search = renderOnArabicPage(
            <InstitutionSearchSelect onInstitutionSelected={() => {}} initialCountryCode="RO" />,
        );
        await screen.findByText(school.name);
        expect(directionOf(school.name)).toBe('auto');
        search.unmount();

        const step = renderOnArabicPage(
            <InstitutionSelectionStep
                currentInstitution={school}
                pendingRequest={null}
                onNavigateToInstitutions={() => {}}
            />,
        );
        expect(directionOf(school.name)).toBe('auto');
        step.unmount();

        renderOnArabicPage(
            <InstitutionSelectionStep
                currentInstitution={null}
                pendingRequest={
                    { id: 1, institution: school, status: 'PENDING' } as MembershipRequest
                }
                onNavigateToInstitutions={() => {}}
            />,
        );
        expect(directionOf(school.name)).toBe('auto');
    });
});
