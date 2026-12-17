/**
 * Appealing more problems after a first appeal. The window and the button that opens it were
 * drawn only while a problem was left to choose, so choosing the last one closed the window
 * in which its appeal had to be written, and nothing could open it again.
 */
import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppealResponse } from '@/lib/api';
import type { CompetitionUserResponse, Problem } from '@/lib/types';
import messages from '@/locales/en.json';

const api = vi.hoisted(() => ({ createAppeals: vi.fn(), getMyAppeals: vi.fn() }));

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/api', () => api);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
}));

import { AppealSection } from '@/components/appeal-section';

const t = messages.appeals;
const NOW = new Date('2026-12-15T10:00:00Z');
const DEADLINE = '2026-12-15T12:00:00Z';

const TITLES: Record<number, string> = { 1: 'Iris', 2: 'Forests', 3: 'Rain' };

function appeal(problemId: number, explanation = 'The answer key is wrong.'): AppealResponse {
    return {
        id: 100 + problemId,
        competitionId: 38,
        userId: 'user-1',
        problemId,
        problemTitle: TITLES[problemId],
        explanation,
        status: 'PENDING',
        adminResponse: null,
        createdAt: NOW.toISOString(),
        updatedAt: null,
    };
}

async function showSection({
    attempted = [1, 2, 3],
    appealed = [1],
    appealDeadline = DEADLINE,
}: { attempted?: number[]; appealed?: number[]; appealDeadline?: string } = {}) {
    api.getMyAppeals.mockResolvedValue(appealed.map((problemId) => appeal(problemId)));
    const competition = {
        id: 38,
        name: 'Winter-Warmup',
        joined: true,
        hasAppeal: appealed.length > 0,
        appealDeadline,
        problems: attempted.map(
            (id) => ({ id, title: TITLES[id], lastAttemptedScore: 40 }) as Problem,
        ),
    } as CompetitionUserResponse;
    render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Europe/Bucharest">
            <AppealSection competition={competition} />
        </NextIntlClientProvider>,
    );
    await screen.findByRole('heading', { level: 2 });
}

const dialog = () => screen.queryByRole('dialog');
// The page behind an open window is hidden from screen readers, hence `hidden`.
const opener = () => screen.queryByRole('button', { name: t.appealOther, hidden: true });
const choice = (title: string) => screen.getByRole('button', { name: `${title} (40p)` });
const reason = (title: string) =>
    screen.getByRole('textbox', { name: t.explanationAria.replace('{problem}', title) });
const sentAppeals = () => screen.getAllByRole('article').map((row) => row.textContent);

describe('AppealSection', () => {
    let user: ReturnType<typeof userEvent.setup>;

    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
        user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        api.createAppeals.mockImplementation(
            async (_competitionId: number, drafts: { problemId: number; explanation: string }[]) =>
                drafts.map((draft) => appeal(draft.problemId, draft.explanation)),
        );
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    describe('for someone who has already sent an appeal', () => {
        it('keeps the window and its button when the last problem is chosen', async () => {
            await showSection();
            await user.click(opener()!);

            await user.click(choice('Forests'));
            expect(dialog()).toBeInTheDocument();
            await user.click(choice('Rain'));

            expect(dialog()).toBeInTheDocument();
            expect(opener()).toBeInTheDocument();
            expect(reason('Forests')).toBeInTheDocument();
            expect(reason('Rain')).toHaveFocus();
        });

        it('keeps them when the only problem left is chosen', async () => {
            await showSection({ attempted: [1, 2] });
            await user.click(opener()!);

            await user.click(choice('Forests'));

            expect(dialog()).toBeInTheDocument();
            expect(opener()).toBeInTheDocument();
            expect(reason('Forests')).toHaveFocus();
        });

        it('keeps them when all the problems are chosen at once', async () => {
            await showSection();
            await user.click(opener()!);

            await user.click(screen.getByRole('button', { name: 'Select all (2)' }));

            expect(dialog()).toBeInTheDocument();
            expect(opener()).toBeInTheDocument();
            expect(reason('Forests')).toBeInTheDocument();
            expect(reason('Rain')).toHaveFocus();
        });

        it('sends the last appeals, and then has nothing more to offer', async () => {
            await showSection();
            await user.click(opener()!);
            await user.click(screen.getByRole('button', { name: 'Select all (2)' }));
            await user.type(reason('Forests'), 'Test 3 expects the wrong class.');
            await user.type(reason('Rain'), 'My file was read with commas.  ');
            await user.click(screen.getByRole('button', { name: 'Submit 2 appeals' }));

            expect(api.createAppeals).toHaveBeenCalledExactlyOnceWith(38, [
                { problemId: 2, explanation: 'Test 3 expects the wrong class.' },
                { problemId: 3, explanation: 'My file was read with commas.' },
            ]);
            expect(await screen.findByRole('dialog', { name: t.successTitle })).toBeInTheDocument();

            await act(() => vi.advanceTimersByTimeAsync(1200));
            expect(dialog()).toBeNull();
            expect(opener()).toBeNull();
            expect(sentAppeals()).toEqual(['IrisPending', 'ForestsPending', 'RainPending']);
            // The page behind the window can be used again.
            await user.click(screen.getByRole('button', { name: /Rain/ }));
            expect(screen.getByText('My file was read with commas.')).toBeInTheDocument();
        });

        it('closes after an appeal is sent and offers the problem that is left', async () => {
            await showSection();
            await user.click(opener()!);
            await user.click(choice('Forests'));
            await user.type(reason('Forests'), 'Test 3 expects the wrong class.');
            await user.click(screen.getByRole('button', { name: 'Submit appeal' }));
            await act(() => vi.advanceTimersByTimeAsync(1200));

            expect(dialog()).toBeNull();
            expect(sentAppeals()).toEqual(['IrisPending', 'ForestsPending']);
            await user.click(opener()!);
            expect(choice('Rain')).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Forests/ })).toBeNull();
        });

        it('keeps what was written in the last appeal when sending fails', async () => {
            api.createAppeals.mockRejectedValue(new Error('offline'));
            await showSection({ attempted: [1, 2] });
            await user.click(opener()!);
            await user.click(choice('Forests'));
            await user.type(reason('Forests'), 'Test 3 expects the wrong class.');
            await user.click(screen.getByRole('button', { name: 'Submit appeal' }));

            expect(await screen.findByRole('alert')).toHaveTextContent(t.submitError);
            expect(reason('Forests')).toHaveValue('Test 3 expects the wrong class.');
            expect(screen.getByRole('button', { name: 'Submit appeal' })).toBeEnabled();
        });

        it('can be closed and opened again after the last problem was chosen', async () => {
            await showSection({ attempted: [1, 2] });
            await user.click(opener()!);
            await user.click(choice('Forests'));
            await user.click(screen.getByRole('button', { name: t.cancel }));

            expect(dialog()).toBeNull();
            expect(opener()).toHaveFocus();

            await user.click(opener()!);
            expect(choice('Forests')).toHaveAttribute('aria-pressed', 'false');
            expect(screen.getByText(t.selectPrompt)).toBeInTheDocument();
        });

        it('asks before it throws away what was written in the last appeal', async () => {
            await showSection({ attempted: [1, 2] });
            await user.click(opener()!);
            await user.click(choice('Forests'));
            await user.type(reason('Forests'), 'Test 3');

            await user.keyboard('{Escape}');
            await user.click(screen.getByRole('button', { name: t.continueEditing }));
            expect(reason('Forests')).toHaveValue('Test 3');

            await user.click(screen.getByRole('button', { name: t.cancel }));
            await user.click(screen.getByRole('button', { name: t.discard }));
            expect(dialog()).toBeNull();
            expect(opener()).toBeInTheDocument();
        });

        it('offers nothing when every attempted problem has its appeal', async () => {
            await showSection({ attempted: [1, 2], appealed: [1, 2] });

            expect(sentAppeals()).toEqual(['IrisPending', 'ForestsPending']);
            expect(opener()).toBeNull();
        });
    });

    describe('after the deadline', () => {
        it('offers no more appeals', async () => {
            await showSection({ appealDeadline: '2026-12-15T09:00:00Z' });

            expect(sentAppeals()).toEqual(['IrisPending']);
            expect(opener()).toBeNull();
        });

        it('closes the window if it passes while the window is open', async () => {
            await showSection({ attempted: [1, 2] });
            await user.click(opener()!);
            expect(dialog()).toBeInTheDocument();

            await act(() => vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000));
            expect(dialog()).toBeNull();
            expect(opener()).toBeNull();
        });
    });

    it('takes a first appeal for every problem as before', async () => {
        await showSection({ attempted: [1, 2], appealed: [] });
        await user.click(screen.getByRole('button', { name: t.submitAppeal }));
        await user.click(screen.getByRole('button', { name: 'Select all (2)' }));
        await user.type(reason('Iris'), 'The answer key is wrong.');
        await user.type(reason('Forests'), 'Test 3 expects the wrong class.');
        await user.click(screen.getByRole('button', { name: 'Submit 2 appeals' }));
        expect(await screen.findByRole('dialog', { name: t.successTitle })).toBeInTheDocument();

        await act(() => vi.advanceTimersByTimeAsync(1200));
        expect(dialog()).toBeNull();
        expect(sentAppeals()).toEqual(['IrisPending', 'ForestsPending']);
        expect(opener()).toBeNull();
    });
});
