import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';

import type { Achievement } from '@/lib/types';
import enMessages from '@/locales/en.json';
import { AchievementCard } from './achievement-card';
import { AchievementIcon } from './achievement-icon';

const achievement: Achievement = {
    id: 7,
    code: 'FIRST_SOLVE',
    name: 'First Steps',
    description: 'Solve a problem.',
    iconUrl: '/achievements/first-solve.svg',
    category: 'PROBLEM_SOLVING',
    rarity: 'RARE',
    xpReward: 50,
    targetValue: 1,
    isSecret: false,
    unlockedPercentage: 25,
};

describe('Achievement artwork', () => {
    it('uses the local trophy for a missing or blank URL', () => {
        const { container, rerender } = render(<AchievementIcon className="h-12 w-12" />);
        expect(container.querySelector('img')).toHaveAttribute('src', '/achievements/champion.svg');
        rerender(<AchievementIcon src="  " className="h-12 w-12" />);
        expect(container.querySelector('img')).toHaveAttribute('src', '/achievements/champion.svg');
    });

    it('falls back after an image error and displays a replacement source', () => {
        const src = 'https://example.test/award.svg';
        const { container, rerender } = render(<AchievementIcon src={src} className="h-12 w-12" />);
        const image = container.querySelector('img')!;
        expect(image).toHaveAttribute('src', src);
        fireEvent.error(image);
        expect(image).toHaveAttribute('src', '/achievements/champion.svg');
        rerender(<AchievementIcon src={achievement.iconUrl} className="h-12 w-12" />);
        expect(image).toHaveAttribute('src', achievement.iconUrl);
    });

    it('keeps artwork decorative and communicates the unlock state through the card', () => {
        const card = (earned: boolean) => (
            <NextIntlClientProvider
                locale="en"
                messages={{ achievements: enMessages.achievements }}
            >
                <AchievementCard
                    achievement={achievement}
                    userAchievement={
                        earned
                            ? { id: 3, achievement, unlockedAt: new Date(), isShowcased: false }
                            : undefined
                    }
                    footerBadge={<span>25%</span>}
                />
            </NextIntlClientProvider>
        );
        const { rerender } = render(card(false));
        const locked = screen.getByRole('article', { name: 'First Steps, Rare, Locked' });
        const image = locked.querySelector('img');
        expect(image).toHaveAttribute('src', achievement.iconUrl);
        expect(image).toHaveAttribute('alt', '');
        expect(image).toHaveAttribute('aria-hidden', 'true');
        expect(locked.querySelector('.lucide-lock')).toBeInTheDocument();
        expect(locked).toHaveTextContent('25%');
        expect(locked).toHaveTextContent('+50 XP');

        rerender(card(true));
        const unlocked = screen.getByRole('article', { name: 'First Steps, Rare, Unlocked' });
        expect(unlocked.querySelector('.lucide-lock')).toBeNull();
        expect(unlocked.querySelector('img')).toHaveAttribute('src', achievement.iconUrl);
    });
});
