import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';
import type { RatingChange, RatingProfile } from '@/lib/rating';
import type { UserProfile } from '@/lib/types';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams('token=secret'),
}));
vi.mock('@/lib/email-visibility', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/email-visibility')>()),
    verifyPublicEmail: async () => ({ username: 'ana_' }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProfile: vi.fn() }),
}));
// The parts of the page this test is not about.
vi.mock('@/components/rating/profile-rating-card', () => ({ ProfileRatingCard: () => null }));
vi.mock('@/components/achievements/achievements-section', () => ({
    AchievementsSection: () => null,
}));

import { ProfileAcademyCard } from '@/components/academy/profile-academy-card';
import { AchievementShowcase } from '@/components/achievements/achievement-showcase';
import { ProfileView } from '@/components/profile-view';
import { PublicEmailVerifyView } from '@/components/settings/public-email-verify-view';

const profile: UserProfile = {
    userId: 'user-1',
    username: 'ana_',
    firstName: null,
    lastName: null,
    email: null,
    joinedAt: new Date('2026-01-10T10:00:00Z'),
    avatar: null,
    bio: null,
    location: null,
    website: null,
    github: null,
    totalScore: 0,
    problemsSolved: 0,
    averageScore: 0,
    rank: 0,
    leaderboardPlaced: false,
};

describe('a profile on the Arabic site', () => {
    afterEach(cleanup);

    it('shows a bio in the direction of its own words', () => {
        const { unmount } = renderOnArabicPage(
            <ProfileView profile={{ ...profile, bio: '“Can I? I will!”' }} />,
        );
        expect(directionOf('“Can I? I will!”')).toBe('ltr');
        unmount();

        const bio = 'Python لغتي المفضلة.';
        renderOnArabicPage(<ProfileView profile={{ ...profile, bio }} />);
        expect(directionOf(bio)).toBe('rtl');
    });

    it('shows the best round from its beginning, cut to one line as it is', () => {
        const round: RatingChange = {
            competitionId: 11,
            competitionName: 'Etapa Locală - Secțiunea Claselor 11-12 - ONIA 2026',
            competitionNameEn: null,
            date: '2026-02-14T10:00:00Z',
            ratingBefore: 1000,
            ratingAfter: 1402,
            delta: 402,
            rank: 62,
            fieldSize: 217,
            performance: 2335,
            titleBefore: null,
            titleAfter: 'PRACTITIONER',
            first: true,
            low: 1449,
            high: 1863,
            weight: 1,
            score: 200,
        };
        const rating: RatingProfile = {
            rating: 1402,
            title: 'PRACTITIONER',
            peak: 1402,
            peakTitle: 'PRACTITIONER',
            contests: 1,
            history: [round],
            place: 5,
            ratedStudents: 357,
            low: 1300,
            high: 1500,
            bestPerformance: 2335,
            start: 1000,
            nextRound: null,
        };
        renderOnArabicPage(<ProfileView profile={profile} rating={rating} />);
        expect(directionOf(round.competitionName)).toBe('ltr');
    });

    it('shows the courses of the Academy and the achievements in their own direction', () => {
        const { unmount } = renderOnArabicPage(
            <ProfileAcademyCard
                progress={{
                    available: true,
                    lessonsCompleted: 3,
                    lastCompletedAt: null,
                    coursesFinished: 0,
                    courses: [
                        {
                            id: 'python',
                            title: 'Primii pași în Python (1)',
                            level: null,
                            url: 'https://ai-academia.ro/cursuri/python-start',
                            done: 3,
                            total: 9,
                            finished: false,
                            lastCompletedAt: null,
                        },
                    ],
                }}
            />,
        );
        expect(directionOf('Primii pași în Python (1)')).toBe('ltr');
        unmount();

        renderOnArabicPage(
            <AchievementShowcase
                isOwnProfile={false}
                achievements={[
                    {
                        id: 1,
                        unlockedAt: new Date('2026-12-01T10:00:00Z'),
                        isShowcased: true,
                        showcaseOrder: 0,
                        achievement: {
                            id: 1,
                            code: 'NEW_CODE',
                            name: 'First steps!',
                            description: 'Text.',
                            category: 'PROBLEM_SOLVING',
                            rarity: 'COMMON',
                            xpReward: 10,
                            targetValue: 1,
                            isSecret: false,
                            unlockedPercentage: 10,
                        },
                    },
                ]}
            />,
        );
        expect(directionOf('First steps!')).toBe('ltr');
    });

    it('sets the username apart in the sentence that confirms an address', async () => {
        renderOnArabicPage(<PublicEmailVerifyView />);
        // Once the address is confirmed.
        expect(await screen.findByText((text) => text.includes(setApart('ana_')))).toHaveProperty(
            'tagName',
            'P',
        );
    });
});
