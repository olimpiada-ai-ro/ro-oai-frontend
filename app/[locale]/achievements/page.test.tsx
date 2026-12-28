import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import ro from '@/locales/ro.json';
import AchievementsPage from './page';

vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('@/lib/platform-fonts', () => ({ platformDisplay: {}, platformSans: {} }));
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }));
vi.mock('@/lib/api', () => ({
    fetchAchievementLeaderboard: async () => ({ content: [] }),
    fetchAchievements: async () => [
        {
            id: 1,
            code: 'NEW_YEAR_SUBMISSION_2027',
            name: 'New Year’s Submit',
            description: 'Submit a solution on New Year’s Eve.',
            iconUrl: '/achievements/new-year-submission-2027.svg',
            category: 'SPECIAL',
            rarity: 'EPIC',
            xpReward: 27,
            isSecret: false,
            isActive: true,
            unlockedPercentage: 0,
        },
        {
            id: 2,
            code: 'NIGHT_OWL',
            name: 'Night Owl',
            description: 'Submit a solution after midnight.',
            iconUrl: '/achievements/night-owl.svg',
            category: 'SPECIAL',
            rarity: 'RARE',
            xpReward: 10,
            isSecret: false,
            isActive: true,
            unlockedPercentage: 0,
        },
    ],
}));

it('finds the New Year badge by its Romanian title, local time or original name', async () => {
    render(
        <NextIntlClientProvider locale="ro" messages={ro} timeZone="Europe/Bucharest">
            <AchievementsPage />
        </NextIntlClientProvider>,
    );

    const input = await screen.findByRole('searchbox');
    expect(screen.getByText('Bufniță de Noapte')).toBeTruthy();
    for (const value of ['Submit între ani', 'submit intre ani', '23:58', 'New Year']) {
        fireEvent.change(input, { target: { value } });
        expect(screen.getByText('Submit între ani')).toBeTruthy();
        expect(screen.queryByText('Bufniță de Noapte')).toBeNull();
    }
});
