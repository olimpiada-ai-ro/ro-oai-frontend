import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { TheoryOverview } from '@/lib/theory';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    startDailyQuiz: vi.fn(),
    startMistakesReview: vi.fn(),
    startTheorySimulation: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/theory', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/theory')>()),
    startDailyQuiz: mocks.startDailyQuiz,
    startMistakesReview: mocks.startMistakesReview,
    startTheorySimulation: mocks.startTheorySimulation,
}));

import { TheoryHome } from '@/components/theory/theory-home';

function overview(overrides: Partial<TheoryOverview> = {}): TheoryOverview {
    return {
        available: true,
        publishedQuestions: 56,
        daily: {
            date: '2026-12-04',
            state: 'NOT_STARTED',
            answered: 0,
            total: 5,
            correct: 0,
            sessionId: null,
        },
        streak: { current: 3, longest: 6, doneToday: false },
        mistakes: 4,
        simulation: { available: true, questions: 15, minutes: 45, running: null, recent: [] },
        topics: [
            {
                topic: 'KNN',
                section: 'CLASSICAL_ML',
                questions: 2,
                answered: 2,
                correct: 1,
            },
            {
                topic: 'VALUE_FUNCTIONS',
                section: 'REINFORCEMENT_LEARNING',
                questions: 2,
                answered: 0,
                correct: 0,
            },
        ],
        ...overrides,
    };
}

function renderHome(data: TheoryOverview) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <TheoryHome overview={data} />
        </NextIntlClientProvider>,
    );
}

describe('the theory trainer’s home (T-17)', () => {
    beforeEach(() => {
        mocks.push.mockReset();
        mocks.startDailyQuiz.mockReset();
        mocks.startMistakesReview.mockReset();
        mocks.startTheorySimulation.mockReset();
    });

    it('starts today’s quiz and opens it', async () => {
        mocks.startDailyQuiz.mockResolvedValue({ id: 31 });
        renderHome(overview());

        expect(screen.getByRole('heading', { name: '5 întrebări pentru azi' })).toBeInTheDocument();
        expect(screen.getByText('3 zile la rând')).toBeInTheDocument();
        expect(screen.getByText('Fă quiz-ul de azi ca să nu pierzi seria.')).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Începe quiz-ul' }));

        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/theory/session/31'));
    });

    it('offers today’s answers instead of a second quiz once it is done', () => {
        renderHome(
            overview({
                daily: {
                    date: '2026-12-04',
                    state: 'DONE',
                    answered: 5,
                    total: 5,
                    correct: 4,
                    sessionId: 31,
                },
                streak: { current: 4, longest: 6, doneToday: true },
            }),
        );

        expect(
            screen.getByRole('heading', { name: 'Gata pe azi: 4 din 5 corecte' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Vezi răspunsurile de azi' })).toHaveAttribute(
            'href',
            '/theory/session/31',
        );
        expect(screen.queryByRole('button', { name: 'Începe quiz-ul' })).not.toBeInTheDocument();
        expect(screen.getByText('Cea mai lungă serie a ta: 6 zile.')).toBeInTheDocument();
    });

    it('reviews mistakes only when there are some', async () => {
        mocks.startMistakesReview.mockResolvedValue({ id: 40 });
        const { unmount } = renderHome(overview());
        await userEvent.click(screen.getByRole('button', { name: 'Reia greșelile' }));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/theory/session/40'));
        unmount();

        renderHome(overview({ mistakes: 0 }));
        expect(screen.queryByRole('button', { name: 'Reia greșelile' })).not.toBeInTheDocument();
        expect(screen.getByText(/Nicio greșeală de reluat/)).toBeInTheDocument();
    });

    it('resumes a running simulation and lists the finished ones', () => {
        renderHome(
            overview({
                simulation: {
                    available: true,
                    questions: 15,
                    minutes: 45,
                    running: {
                        id: 50,
                        kind: 'SIMULATION',
                        startedAt: '2026-12-04T08:00:00Z',
                        endsAt: '2026-12-04T08:45:00Z',
                        finishedAt: null,
                        score: null,
                        maxScore: 28,
                        answered: 3,
                        total: 15,
                    },
                    recent: [
                        {
                            id: 44,
                            kind: 'SIMULATION',
                            startedAt: '2026-12-01T16:00:00Z',
                            endsAt: '2026-12-01T16:45:00Z',
                            finishedAt: '2026-12-01T16:40:00Z',
                            score: 21,
                            maxScore: 28,
                            answered: 15,
                            total: 15,
                        },
                    ],
                },
            }),
        );

        expect(screen.getByRole('button', { name: 'Continuă simularea' })).toBeInTheDocument();
        const past = screen.getByRole('link', { name: /21 din 28 puncte/ });
        expect(past).toHaveAttribute('href', '/theory/session/44');
    });

    it('says when the bank is too small for a simulation', () => {
        renderHome(
            overview({
                simulation: {
                    available: false,
                    questions: 15,
                    minutes: 45,
                    running: null,
                    recent: [],
                },
            }),
        );
        expect(
            screen.getByText('Simulările se deschid când sunt publicate cel puțin 15 întrebări.'),
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Începe o simulare' })).not.toBeInTheDocument();
    });

    it('explains a start that failed, next to the button that failed', async () => {
        const { TheoryError } = await import('@/lib/theory');
        mocks.startTheorySimulation.mockRejectedValue(new TheoryError(403));
        renderHome(overview());

        await userEvent.click(screen.getByRole('button', { name: 'Începe o simulare' }));

        const section = screen.getByRole('region', { name: 'Simulare de teorie' });
        // Competition mode closes practice only for a round's participants (task Q-07).
        expect(await within(section).findByRole('alert')).toHaveTextContent(
            'Antrenorul de teorie este închis până la sfârșitul rundei care se desfășoară în mod competiție. Revine după ce runda se încheie.',
        );
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it('shows each syllabus section with the student’s standing per topic', () => {
        renderHome(overview());

        const classical = screen.getByRole('region', { name: 'Învățare automată clasică' });
        expect(within(classical).getByText('K-NN')).toBeInTheDocument();
        expect(within(classical).getByText('1 din 2 corecte')).toBeInTheDocument();
        const rl = screen.getByRole('region', { name: 'Învățare prin recompensă' });
        expect(within(rl).getByText('Încă nimic')).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: /Programa IOAI oficială \(PDF\)/ }),
        ).toHaveAttribute('href', expect.stringContaining('ioai-official.org'));
    });
});
