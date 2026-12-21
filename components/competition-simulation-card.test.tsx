import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { SimulationAttempt, SimulationState } from '@/lib/simulation';

vi.mock('next/navigation', () => ({
    usePathname: () => '/ro/competitions/12',
}));

vi.mock('@/i18n/routing', async () => {
    const ReactModule = await import('react');
    return {
        Link: ReactModule.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

const api = vi.hoisted(() => ({
    fetchSimulationState: vi.fn(),
    startSimulation: vi.fn(),
    finishSimulation: vi.fn(),
}));

vi.mock('@/lib/simulation', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/simulation')>()),
    ...api,
}));

import { CompetitionSimulationCard } from './competition-simulation-card';

const NOW = '2026-12-03T10:00:00Z';

const state: SimulationState = {
    competitionId: 12,
    eligible: true,
    reason: null,
    durationMinutes: 365,
    officialParticipants: 217,
    serverTime: NOW,
    running: null,
    finished: [],
    runningElsewhereCompetitionId: null,
};

const problems = [
    {
        problemId: 93,
        title: 'Muzeele din România (11-12)',
        titleEn: null,
        score: 100,
        submissions: 3,
        pending: 0,
        submissionLimit: 20,
        officialTopScore: 100,
    },
    {
        problemId: 95,
        title: 'Churn (11-12)',
        titleEn: null,
        score: 60,
        submissions: 1,
        pending: 0,
        submissionLimit: 20,
        officialTopScore: 100,
    },
];

const running: SimulationAttempt = {
    id: 7,
    competitionId: 12,
    startedAt: '2026-12-03T09:00:00Z',
    endsAt: '2026-12-03T12:00:00Z',
    finishedAt: null,
    status: 'RUNNING',
    totalScore: 160,
    pendingSubmissions: 0,
    problems,
    result: null,
};

const finished: SimulationAttempt = {
    ...running,
    status: 'FINISHED',
    finishedAt: '2026-12-03T11:00:00Z',
    result: {
        rank: 12,
        rankedAmong: 218,
        tiedWith: 3,
        betterThanPercent: 85,
        topScore: 200,
        medianScore: 150,
    },
};

function renderCard(initialState: SimulationState, signedIn = true) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <CompetitionSimulationCard initialState={initialState} signedIn={signedIn} />
        </NextIntlClientProvider>,
    );
}

describe('CompetitionSimulationCard (task T-07)', () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.setSystemTime(new Date(NOW));
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('offers to simulate a finished round with its duration and field', async () => {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        api.startSimulation.mockResolvedValue(running);
        api.fetchSimulationState.mockResolvedValue({ ...state, running });
        renderCard(state);

        expect(screen.getByRole('heading', { name: 'Simulează această competiție' })).toBeVisible();
        expect(screen.getByText(/în 6 ore și 5 min/)).toBeInTheDocument();
        expect(screen.getByText(/printre 217 participanți\./)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Începe simularea' }));
        expect(api.startSimulation).toHaveBeenCalledWith(12);
        expect(
            await screen.findByRole('heading', { name: 'Simulare în desfășurare' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('timer')).toHaveTextContent('2:00:00');
        expect(screen.getByRole('link', { name: 'Muzeele din România (11-12)' })).toHaveAttribute(
            'href',
            '/problems/93',
        );
        expect(screen.getByText('3 / 20')).toBeInTheDocument();
    });

    it('asks before finishing early', async () => {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        api.finishSimulation.mockResolvedValue(finished);
        api.fetchSimulationState.mockResolvedValue({ ...state, finished: [finished] });
        renderCard({ ...state, running });

        await user.click(screen.getByRole('button', { name: 'Termină simularea acum' }));
        expect(screen.getByText(/Sigur vrei să termini acum/)).toBeInTheDocument();
        expect(api.finishSimulation).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Termină simularea acum' }));
        expect(api.finishSimulation).toHaveBeenCalledWith(12, 7);
        expect(await screen.findByText('Ai fi fost pe locul 12 din 218')).toBeInTheDocument();
    });

    it('counts down and fetches the result when the time is up', async () => {
        api.fetchSimulationState.mockResolvedValue({ ...state, finished: [finished] });
        renderCard({ ...state, running: { ...running, endsAt: '2026-12-03T10:00:05Z' } });

        expect(screen.getByRole('timer')).toHaveTextContent('0:05');
        await act(async () => {
            vi.advanceTimersByTime(6000);
        });
        expect(api.fetchSimulationState).toHaveBeenCalledWith(12);
        expect(await screen.findByText('Ai fi fost pe locul 12 din 218')).toBeInTheDocument();
    });

    it('shows where the student would have placed', () => {
        renderCard({ ...state, finished: [finished] });

        expect(screen.getByText('Ai fi fost pe locul 12 din 218')).toBeInTheDocument();
        expect(
            screen.getByText(
                /la egalitate cu 3 participanți · Mai bine decât 85% dintre participanți/,
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Simulează din nou' })).toBeInTheDocument();
    });

    it('sends visitors to sign in and says when another simulation runs', () => {
        const { unmount } = renderCard(state, false);
        const login = screen.getByRole('link', { name: 'Autentifică-te ca să începi o simulare' });
        expect(login).toHaveAttribute('href', '/login?callbackUrl=%2Fro%2Fcompetitions%2F12');
        expect(login).toHaveAttribute('rel', 'nofollow');
        unmount();

        renderCard({ ...state, runningElsewhereCompetitionId: 15 });
        expect(screen.queryByRole('button', { name: 'Începe simularea' })).not.toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'Mergi la simularea în desfășurare' }),
        ).toHaveAttribute('href', '/competitions/15');
    });

    it('waits for final results, and hides itself for rounds that cannot be simulated', () => {
        const { unmount } = renderCard({ ...state, eligible: false, reason: 'RESULTS_NOT_FINAL' });
        expect(
            screen.getByText('Simularea va fi disponibilă după publicarea rezultatelor finale.'),
        ).toBeInTheDocument();
        unmount();

        const { container } = renderCard({ ...state, eligible: false, reason: 'TOO_LONG' });
        expect(container).toBeEmptyDOMElement();
    });
});
