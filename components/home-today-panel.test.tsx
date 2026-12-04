import { render, screen, within } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { HomeTodayPanel } from '@/components/home-today-panel';
import type { NextProblem } from '@/lib/problem-guidance';
import type { Today } from '@/lib/today';
import type { Problem } from '@/lib/types';

vi.mock('next-intl/server', async () => {
    const { createTranslator } = await import('next-intl');
    const messages = (await import('@/locales/ro.json')).default;
    return {
        getTranslations: async (namespace: string) =>
            createTranslator({ locale: 'ro', messages, namespace: namespace as never }),
    };
});

vi.mock('@/i18n/routing', () => ({
    Link: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
}));

function problem(id: number, title: string, lastAttemptedScore: number | null = null): Problem {
    return { id, title, difficulty: 'EASY', lastAttemptedScore } as unknown as Problem;
}

function next(id: number, title: string): NextProblem {
    return {
        reason: 'RECOMMENDED',
        problem: problem(id, title),
        pathModuleSlug: null,
        pathModuleTitle: null,
        pathModuleTitleEn: null,
    } as NextProblem;
}

const noStreak = {
    current: 0,
    longest: 0,
    activeToday: false,
    atRisk: false,
    lastActivityDate: null,
};

async function renderPanel(today: Today) {
    render(await HomeTodayPanel({ today, locale: 'ro', firstProblemHref: '/problems/374' }));
    return screen.getByRole('list');
}

describe('HomeTodayPanel', () => {
    it('shows Problem 0 once to a newcomer whose next problem is Problem 0', async () => {
        const list = await renderPanel({
            lastProblem: null,
            nextProblem: next(374, 'Primul tău model: va ploua mâine?'),
            path: null,
            streak: noStreak,
        });

        expect(screen.getByText('Prima ta problemă')).toBeInTheDocument();
        expect(screen.queryByText('Următoarea problemă')).not.toBeInTheDocument();
        expect(
            within(list)
                .getAllByRole('link')
                .filter((link) => link.getAttribute('href') === '/problems/374'),
        ).toHaveLength(1);
        expect(list.className).toContain('xl:grid-cols-3');
        expect(screen.getByText('Nicio serie în curs')).toBeInTheDocument();
    });

    it('keeps both tiles when the next problem is another one', async () => {
        const list = await renderPanel({
            lastProblem: null,
            nextProblem: next(23, 'Intro Python'),
            path: null,
            streak: noStreak,
        });

        expect(screen.getByText('Următoarea problemă')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Intro Python/ })).toHaveAttribute(
            'href',
            '/problems/23',
        );
        expect(list.className).toContain('xl:grid-cols-4');
    });

    it('counts a weekly streak in weeks', async () => {
        await renderPanel({
            lastProblem: null,
            nextProblem: null,
            path: null,
            streak: { ...noStreak, current: 3, longest: 4, atRisk: true, mode: 'WEEKLY' },
        });

        expect(screen.getByText('3 săptămâni la rând')).toBeInTheDocument();
        expect(
            screen.getByText(/Trimite o soluție până duminică seara ca să nu pierzi seria\./),
        ).toBeInTheDocument();
        expect(screen.getByText(/Recordul tău: 4 săptămâni\./)).toBeInTheDocument();
    });

    it('counts the streak in days once there is one', async () => {
        await renderPanel({
            lastProblem: {
                problem: problem(374, 'Primul tău model: va ploua mâine?', 60),
                lastScore: 60,
                lastStatus: 'EVALUATED',
                lastSubmittedAt: '2026-12-03T10:00:00Z',
            },
            nextProblem: next(374, 'Primul tău model: va ploua mâine?'),
            path: null,
            streak: { ...noStreak, current: 2, longest: 5, activeToday: true },
        });

        // With a submission, the first tile continues the problem and the next tile stays.
        expect(screen.getByText('Continuă problema')).toBeInTheDocument();
        expect(screen.getByText('Următoarea problemă')).toBeInTheDocument();
        expect(screen.getByText('2 zile la rând')).toBeInTheDocument();
        expect(screen.getByText(/Ai bifat ziua de azi\./)).toBeInTheDocument();
    });
});
