import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { CompetitionDetails } from '@/components/competition-details';
import type { CompetitionType, Problem } from '@/lib/types';
import messages from '@/locales/ro.json';

vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/ro/competitions/37',
    useSearchParams: () => new URLSearchParams('tab=finish'),
    useRouter: () => ({}),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('next/font/google', () => ({ Onest: () => ({}), Unbounded: () => ({}) }));
vi.mock('@/components/disqualification-notification-provider', () => ({
    useDisqualificationNotifications: () => ({}),
}));
vi.mock('@/components/hybrid-competition-panel', () => ({ HybridCompetitionPanel: () => null }));
vi.mock('@/hooks/use-round-rating-changes', () => ({ useRoundRatingChanges: () => ({}) }));

const details = messages.competitions.details;

function renderFinishTab(competitionType: CompetitionType, hasProblems: boolean) {
    const now = Date.now();
    render(
        <NextIntlClientProvider locale="ro" messages={messages} timeZone="Europe/Bucharest">
            <CompetitionDetails
                competition={{
                    id: 37,
                    name: 'Runda 1',
                    competitionType,
                    joined: true,
                    rules: '',
                    description: '',
                    showAwardRank: false,
                    submissionSelectionNotAcknowledged: false,
                    submissionSelectionRequiredCount:
                        competitionType === 'CASUAL' || !hasProblems ? 0 : 2,
                    problems: hasProblems ? [{ id: 1 } as Problem] : [],
                    startTime: new Date(now - 60_000).toISOString(),
                    endTime: new Date(now + 7 * 60_000).toISOString(),
                }}
                leaderboard={{ partialLeaderboard: [], completeLeaderboard: null }}
            />
        </NextIntlClientProvider>,
    );
    expect(screen.getByText(details.finishEarly.button)).toBeTruthy();
}

describe('competition reminders with seven minutes left on the early finish tab', () => {
    it('keeps both selection reminders for classic rounds', async () => {
        renderFinishTab('CLASSIC', true);
        expect(await screen.findByText(details.countdownAlert)).toBeTruthy();
        expect(screen.getByText(details.finishTabAlert)).toBeTruthy();
    });

    it('keeps the timer without either selection reminder for casual rounds', async () => {
        renderFinishTab('CASUAL', true);
        expect(await screen.findByRole('timer')).toBeTruthy();
        expect(screen.queryByText(details.countdownAlert)).toBeNull();
        expect(screen.queryByText(details.finishTabAlert)).toBeNull();
    });

    it.each([true, false])(
        'keeps the hybrid countdown with practical problems = %s',
        async (hasProblems) => {
            renderFinishTab('HYBRID', hasProblems);
            expect(await screen.findByText(details.hybridCountdown)).toBeTruthy();
            expect(!!screen.queryByText(details.finishTabAlert)).toBe(hasProblems);
        },
    );
});
