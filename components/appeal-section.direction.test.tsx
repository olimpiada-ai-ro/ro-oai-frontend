import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type { CompetitionUserResponse, Problem } from '@/lib/types';
import messages from '@/locales/ar.json';

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/lib/api', () => ({
    createAppeals: vi.fn(),
    getMyAppeals: async () => [
        {
            id: 1,
            competitionId: 38,
            userId: 'user-1',
            problemId: 3,
            problemTitle: 'Iris (easy)',
            explanation: 'Text.',
            status: 'PENDING',
            adminResponse: null,
            createdAt: '2026-12-15T10:00:00Z',
            updatedAt: null,
        },
    ],
}));

import { AppealSection } from '@/components/appeal-section';

afterEach(cleanup);

it('runs the English names of problems from left to right in the appeals of the Arabic site', async () => {
    const user = userEvent.setup();
    const problem = (id: number, title: string) =>
        ({ id, title, difficulty: 'EASY', lastAttemptedScore: 40 }) as unknown as Problem;
    renderOnArabicPage(
        <AppealSection
            competition={
                {
                    id: 38,
                    name: 'Winter-Warmup',
                    joined: true,
                    hasAppeal: true,
                    appealDeadline: '2099-12-21T10:00:00Z',
                    problems: [
                        problem(3, 'Iris (easy)'),
                        problem(4, 'Will it rain?'),
                        problem(5, 'Forests (random)'),
                    ],
                } as unknown as CompetitionUserResponse
            }
        />,
    );
    // Among the appeals already made.
    expect((await screen.findByText('Iris (easy)')).closest('button')).not.toBeNull();
    expect(directionOf('Iris (easy)')).toBe('ltr');

    // In the list of problems to choose from, and once chosen.
    await user.click(screen.getByRole('button', { name: messages.appeals.appealOther }));
    expect(directionOf('Will it rain?')).toBe('ltr');
    await user.click(screen.getByRole('button', { name: /Will it rain\?/ }));
    expect(screen.getByRole('heading', { name: 'Will it rain?' }).dir).toBe('ltr');
});
