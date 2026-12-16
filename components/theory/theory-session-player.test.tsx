import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { TheoryQuestion, TheorySession } from '@/lib/theory';

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));

const api = vi.hoisted(() => ({
    answerTheoryQuestion: vi.fn(),
    fetchTheorySession: vi.fn(),
    finishTheorySession: vi.fn(),
}));
vi.mock('@/lib/theory', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/theory')>()),
    answerTheoryQuestion: api.answerTheoryQuestion,
    fetchTheorySession: api.fetchTheorySession,
    finishTheorySession: api.finishTheorySession,
}));

import { TheorySessionPlayer } from '@/components/theory/theory-session-player';
import { loadCodeRenderer, loadLatexRenderer } from '@/lib/rich-text';

beforeAll(async () => {
    // Formulas are drawn once KaTeX has loaded; load it first, as a page shown before has.
    await Promise.all([loadLatexRenderer(), loadCodeRenderer()]);
});

function question(id: number, overrides: Partial<TheoryQuestion> = {}): TheoryQuestion {
    return {
        id,
        topic: 'KNN',
        section: 'CLASSICAL_ML',
        difficulty: 'MEDIUM',
        points: 2,
        prompt: `<p>Întrebarea cu numărul ${id} și $k = 3$</p>`,
        promptEn: null,
        options: [
            { text: '<p>Prima variantă</p>', textEn: null },
            { text: '<p>A doua variantă</p>', textEn: null },
            { text: '<p>A treia variantă</p>', textEn: null },
        ],
        chosenOption: null,
        correct: null,
        correctOption: null,
        explanation: null,
        explanationEn: null,
        ...overrides,
    };
}

function session(overrides: Partial<TheorySession> = {}): TheorySession {
    return {
        id: 9,
        kind: 'DAILY',
        quizDate: '2026-12-04',
        startedAt: '2026-12-04T08:00:00Z',
        endsAt: null,
        finishedAt: null,
        finished: false,
        score: null,
        maxScore: 4,
        serverTime: '2026-12-04T08:00:00Z',
        questions: [question(1), question(2)],
        ...overrides,
    };
}

function renderPlayer(initial: TheorySession) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <TheorySessionPlayer initial={initial} />
        </NextIntlClientProvider>,
    );
}

describe('the daily quiz and the review (T-17)', () => {
    beforeEach(() => {
        api.answerTheoryQuestion.mockReset();
        api.fetchTheorySession.mockReset();
        api.finishTheorySession.mockReset();
    });

    it('asks for a choice before checking, then shows the verdict and the explanation', async () => {
        const answered = session({
            questions: [
                question(1, {
                    chosenOption: 0,
                    correct: false,
                    correctOption: 1,
                    explanation: '<p>Pentru că vecinii votează.</p>',
                }),
                question(2),
            ],
        });
        api.answerTheoryQuestion.mockResolvedValue(answered);
        renderPlayer(session());

        expect(screen.getByRole('heading', { name: 'Întrebarea 1 din 2' })).toBeInTheDocument();
        const check = screen.getByRole('button', { name: 'Verifică' });
        expect(check).toBeDisabled();
        // Nothing is given away before the answer.
        expect(screen.queryByText('Explicație')).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('radio', { name: /Varianta A:/ }));
        await userEvent.click(check);

        expect(api.answerTheoryQuestion).toHaveBeenCalledWith(9, 1, 0);
        expect(
            await screen.findByText('Greșit. Răspunsul corect este varianta B.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Pentru că vecinii votează.')).toBeInTheDocument();
        expect(screen.getByText('Răspunsul tău, greșit')).toBeInTheDocument();
        expect(screen.getByText('Răspunsul corect')).toBeInTheDocument();
        // The answer is final.
        expect(screen.getByRole('radio', { name: /Varianta C:/ })).toBeDisabled();

        await userEvent.click(screen.getByRole('button', { name: 'Următoarea întrebare' }));
        expect(screen.getByRole('heading', { name: 'Întrebarea 2 din 2' })).toHaveFocus();
    });

    it('stays on the last explanation until the student asks for the result', async () => {
        const first = question(1, {
            chosenOption: 1,
            correct: true,
            correctOption: 1,
            explanation: '<p>Prima explicație.</p>',
        });
        const finished = session({
            finished: true,
            finishedAt: '2026-12-04T08:04:00Z',
            score: 4,
            questions: [
                first,
                question(2, {
                    chosenOption: 2,
                    correct: true,
                    correctOption: 2,
                    explanation: '<p>A doua explicație.</p>',
                }),
            ],
        });
        api.answerTheoryQuestion.mockResolvedValue(finished);
        renderPlayer(session({ questions: [first, question(2)] }));

        expect(screen.getByRole('heading', { name: 'Întrebarea 2 din 2' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('radio', { name: /Varianta C:/ }));
        await userEvent.click(screen.getByRole('button', { name: 'Verifică' }));

        expect(await screen.findByText('Corect!')).toBeInTheDocument();
        expect(screen.getByText('A doua explicație.')).toBeInTheDocument();
        expect(screen.queryByText('2 din 2 corecte')).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Vezi rezultatul' }));
        expect(screen.getByRole('heading', { name: '2 din 2 corecte' })).toHaveFocus();
        expect(screen.getByText('4 din 4 puncte')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Înapoi la antrenor' })).toHaveAttribute(
            'href',
            '/theory',
        );
    });

    it('opens a finished quiz straight on its results, wrong answers unfolded', () => {
        renderPlayer(
            session({
                finished: true,
                finishedAt: '2026-12-04T08:04:00Z',
                score: 2,
                questions: [
                    question(1, { chosenOption: 1, correct: true, correctOption: 1 }),
                    question(2, {
                        chosenOption: 0,
                        correct: false,
                        correctOption: 2,
                        explanation: '<p>De aceea.</p>',
                    }),
                ],
            }),
        );

        expect(screen.getByRole('heading', { name: '1 din 2 corecte' })).toBeInTheDocument();
        const items = screen.getAllByRole('listitem');
        const wrong = items.find((item) => within(item).queryByText('Răspuns greșit · 2 puncte'));
        expect(wrong?.querySelector('details')).toHaveAttribute('open');
        const right = items.find((item) => within(item).queryByText('Răspuns corect · 2 puncte'));
        expect(right?.querySelector('details')).not.toHaveAttribute('open');
    });

    it('shows what the server has when the question was already answered elsewhere', async () => {
        const { TheoryError } = await import('@/lib/theory');
        api.answerTheoryQuestion.mockRejectedValue(new TheoryError(409));
        api.fetchTheorySession.mockResolvedValue(
            session({
                questions: [
                    question(1, {
                        chosenOption: 2,
                        correct: true,
                        correctOption: 2,
                        explanation: '<p>Din cealaltă filă.</p>',
                    }),
                    question(2),
                ],
            }),
        );
        renderPlayer(session());

        await userEvent.click(screen.getByRole('radio', { name: /Varianta A:/ }));
        await userEvent.click(screen.getByRole('button', { name: 'Verifică' }));

        expect(await screen.findByText('Din cealaltă filă.')).toBeInTheDocument();
        expect(screen.getByText('Corect!')).toBeInTheDocument();
    });

    it('keeps the choice and says so when the answer cannot be saved', async () => {
        api.answerTheoryQuestion.mockRejectedValue(new Error('offline'));
        renderPlayer(session());

        await userEvent.click(screen.getByRole('radio', { name: /Varianta B:/ }));
        await userEvent.click(screen.getByRole('button', { name: 'Verifică' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Răspunsul nu a putut fi salvat.',
        );
        expect(screen.getByRole('radio', { name: /Varianta B:/ })).toBeChecked();
        expect(screen.getByRole('button', { name: 'Verifică' })).toBeEnabled();
    });
});

describe('a timed simulation (T-17)', () => {
    const running = (overrides: Partial<TheorySession> = {}) =>
        session({
            kind: 'SIMULATION',
            quizDate: null,
            startedAt: '2026-12-04T08:00:00Z',
            endsAt: '2026-12-04T08:45:00Z',
            serverTime: '2026-12-04T08:10:00Z',
            questions: [question(1), question(2), question(3)],
            maxScore: 6,
            ...overrides,
        });

    beforeEach(() => {
        api.answerTheoryQuestion.mockReset();
        api.fetchTheorySession.mockReset();
        api.finishTheorySession.mockReset();
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.setSystemTime(new Date('2026-12-04T08:10:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('counts down on the server clock and saves answers without judging them', async () => {
        api.fetchTheorySession.mockResolvedValue(running());
        api.answerTheoryQuestion.mockResolvedValue(
            running({ questions: [question(1, { chosenOption: 1 }), question(2), question(3)] }),
        );
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        renderPlayer(running());

        const timer = await screen.findByRole('timer');
        await waitFor(() => expect(timer).toHaveTextContent('35:00'));
        expect(screen.getByText('0/3 răspunse')).toBeInTheDocument();

        await user.click(screen.getByRole('radio', { name: /Varianta B:/ }));

        expect(api.answerTheoryQuestion).toHaveBeenCalledWith(9, 1, 1);
        expect(await screen.findByText('1/3 răspunse')).toBeInTheDocument();
        expect(
            await screen.findByText('Răspuns salvat. Îl poți schimba până la predare.'),
        ).toBeInTheDocument();
        // No verdict and no explanation while the paper runs.
        expect(screen.queryByText('Explicație')).not.toBeInTheDocument();
        expect(screen.queryByText(/Răspunsul tău/)).not.toBeInTheDocument();
        expect(screen.getByRole('radio', { name: /Varianta A:/ })).toBeEnabled();
        expect(
            screen.getByRole('button', { name: 'Întrebarea 1, cu răspuns' }),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Întrebarea 3, fără răspuns' }));
        expect(screen.getByRole('heading', { name: 'Întrebarea 3 din 3' })).toHaveFocus();
    });

    it('sends quick answers one at a time, so a slow reply cannot undo a later choice', async () => {
        api.fetchTheorySession.mockResolvedValue(running());
        let releaseFirst: (value: TheorySession) => void = () => {};
        api.answerTheoryQuestion
            .mockImplementationOnce(
                () => new Promise<TheorySession>((resolve) => (releaseFirst = resolve)),
            )
            .mockResolvedValueOnce(
                running({
                    questions: [
                        question(1, { chosenOption: 0 }),
                        question(2, { chosenOption: 2 }),
                        question(3),
                    ],
                }),
            );
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        renderPlayer(running());

        await user.click(screen.getByRole('radio', { name: /Varianta A:/ }));
        await user.click(screen.getByRole('button', { name: 'Întrebarea 2, fără răspuns' }));
        await user.click(screen.getByRole('radio', { name: /Varianta C:/ }));

        // The second answer waits for the first; both already show as chosen.
        expect(api.answerTheoryQuestion).toHaveBeenCalledTimes(1);
        expect(screen.getByText('2/3 răspunse')).toBeInTheDocument();

        releaseFirst(
            running({ questions: [question(1, { chosenOption: 0 }), question(2), question(3)] }),
        );

        await waitFor(() => expect(api.answerTheoryQuestion).toHaveBeenCalledTimes(2));
        expect(api.answerTheoryQuestion).toHaveBeenNthCalledWith(1, 9, 1, 0);
        expect(api.answerTheoryQuestion).toHaveBeenNthCalledWith(2, 9, 2, 2);
        await waitFor(() =>
            expect(screen.getByRole('radio', { name: /Varianta C:/ })).toBeChecked(),
        );
        expect(screen.getByText('2/3 răspunse')).toBeInTheDocument();
        expect(
            screen.getByText('Răspuns salvat. Îl poți schimba până la predare.'),
        ).toBeInTheDocument();
    });

    it('warns about unanswered questions before handing in, then shows the results', async () => {
        api.fetchTheorySession.mockResolvedValue(running());
        api.finishTheorySession.mockResolvedValue(
            running({
                finished: true,
                finishedAt: '2026-12-04T08:12:00Z',
                score: 0,
                questions: [
                    question(1, { correctOption: 1, explanation: '<p>Unu.</p>' }),
                    question(2, { correctOption: 0, explanation: '<p>Doi.</p>' }),
                    question(3, { correctOption: 2, explanation: '<p>Trei.</p>' }),
                ],
            }),
        );
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        renderPlayer(running());

        await user.click(screen.getByRole('button', { name: 'Predă' }));
        const dialog = await screen.findByRole('alertdialog');
        expect(dialog).toHaveTextContent('3 întrebări au rămas fără răspuns');

        await user.click(within(dialog).getByRole('button', { name: 'Predă' }));

        expect(api.finishTheorySession).toHaveBeenCalledWith(9);
        expect(await screen.findByRole('heading', { name: '0 din 3 corecte' })).toBeInTheDocument();
        expect(screen.getByText(/predată după 12 minute/)).toBeInTheDocument();
        expect(screen.getAllByText('Fără răspuns · 2 puncte')).toHaveLength(3);
        // Nothing was answered wrongly, so nothing is promised under "Your mistakes".
        expect(
            screen.getByText(/Întrebările fără răspuns nu intră la „Greșelile tale”/),
        ).toBeInTheDocument();
    });

    it('closes by itself when the time is up', async () => {
        const almostOver = running({ serverTime: '2026-12-04T08:44:58Z' });
        vi.setSystemTime(new Date('2026-12-04T08:44:58Z'));
        api.fetchTheorySession.mockResolvedValueOnce(almostOver).mockResolvedValue(
            running({
                finished: true,
                finishedAt: '2026-12-04T08:45:00Z',
                score: 0,
                questions: [
                    question(1, { correctOption: 1 }),
                    question(2, { correctOption: 0 }),
                    question(3, { correctOption: 2 }),
                ],
            }),
        );
        renderPlayer(almostOver);

        await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent('0:02'));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(3000);
        });

        expect(await screen.findByRole('heading', { name: '0 din 3 corecte' })).toBeInTheDocument();
        expect(api.finishTheorySession).not.toHaveBeenCalled();
    });
});
