import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { CompetitionDetailsWithOnboarding } from '@/components/competition-details-with-onboarding';
import type { Problem } from '@/lib/types';
import en from '@/locales/en.json';
import ro from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({
    locale: 'ro',
    trackCompetition: vi.fn(),
    useOnboardingStatus: vi.fn(),
}));
vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('next/navigation', () => ({
    usePathname: () => `/${mocks.locale}/competitions/37`,
    useSearchParams: () => new URLSearchParams('tab=problems'),
    useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('next/font/google', () => ({ Onest: () => ({}), Unbounded: () => ({}) }));
vi.mock('@/components/disqualification-notification-provider', () => ({
    useDisqualificationNotifications: () => ({}),
}));
vi.mock('@/components/hybrid-competition-panel', () => ({ HybridCompetitionPanel: () => null }));
vi.mock('@/hooks/use-round-rating-changes', () => ({ useRoundRatingChanges: () => ({}) }));
vi.mock('@/hooks/use-onboarding-status', () => ({
    useOnboardingStatus: mocks.useOnboardingStatus,
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackCompetition: mocks.trackCompetition }),
}));

describe('admin competition tests', () => {
    it.each([
        { phase: 'future', start: 1, end: 2, joined: false, locale: 'ro' },
        { phase: 'active', start: -1, end: 1, joined: true, locale: 'en' },
        { phase: 'ended', start: -2, end: -1, joined: false, locale: 'de' },
    ])(
        'opens problems in a $phase round without participation',
        async ({ start, end, joined, locale }) => {
            mocks.locale = locale;
            const messages = locale === 'ro' ? ro : en;
            const now = Date.now();
            const problem = {
                id: 203,
                title: 'Robots',
                difficulty: 'Medium',
                shortDescription: 'Predict a route',
                lastAttemptedScore: 0,
                author: 'ONIA',
            } as Problem;
            render(
                <NextIntlClientProvider
                    locale={locale}
                    messages={messages}
                    timeZone="Europe/Bucharest"
                >
                    <CompetitionDetailsWithOnboarding
                        signedIn
                        competition={{
                            id: 37,
                            name: 'Runda 1',
                            competitionType: 'CLASSIC',
                            testAccess: true,
                            joined,
                            rules: '',
                            description: '',
                            antiCheatEnabled: true,
                            sebRequired: true,
                            missingRequiredFields: true,
                            sessionNotOk: true,
                            disabled: true,
                            showAwardRank: false,
                            submissionSelectionNotAcknowledged: true,
                            submissionSelectionRequiredCount: 2,
                            problems: [problem],
                            startTime: new Date(now + start * 60_000).toISOString(),
                            endTime: new Date(now + end * 60_000).toISOString(),
                        }}
                        leaderboard={{ partialLeaderboard: [], completeLeaderboard: null }}
                    />
                </NextIntlClientProvider>,
            );
            const link = await screen.findByRole('link', { name: /Robots/ });
            expect(link.getAttribute('href')).toBe('/problems/203');
            const series = screen.queryByRole('link', { name: /ONIA Winter-Warmup 2026/ });
            if (locale === 'de') expect(series).toBeNull();
            else expect(series?.getAttribute('href')).toBe('/winter-warmup');
            expect(screen.getByText(locale === 'ro' ? 'Test ADMIN' : 'Admin test')).toBeTruthy();
            expect(
                screen.getByText(
                    locale === 'ro'
                        ? /Doar administratorii globali pot vedea trimiterile tale de test și scorurile lor/
                        : /Only global administrators can see your test submissions and scores/,
                ),
            ).toBeTruthy();
            expect(screen.queryByText(messages.competitions.details.finishEarly.button)).toBeNull();
            expect(screen.queryByText(messages.competitions.details.join)).toBeNull();
            expect(mocks.useOnboardingStatus).not.toHaveBeenCalled();
            expect(mocks.trackCompetition).not.toHaveBeenCalled();
        },
    );
});
