import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PendingSubmission, PendingSubmissions } from '@/lib/submission-queue';

const mocks = vi.hoisted(() => ({ fetchPendingSubmissions: vi.fn() }));

vi.mock('@/lib/submission-queue', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/submission-queue')>()),
    fetchPendingSubmissions: mocks.fetchPendingSubmissions,
}));

import { useSubmissionQueue } from '@/hooks/use-submission-queue';

const PROBLEM = 203;

function waiting(id: number, position = 1, problemId = PROBLEM): PendingSubmission {
    return {
        id,
        problemId,
        problemTitle: 'Roboți în labirint',
        status: 'PROCESSING',
        submittedAt: '2026-12-04T10:15:30Z',
        queuedAt: '2026-12-04T10:15:30Z',
        position,
        etaSeconds: 95,
    };
}

function answer(submissions: PendingSubmission[], waitingCount = 12): PendingSubmissions {
    return { submissions, queue: { waiting: waitingCount, etaSeconds: 140 } };
}

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(next: DocumentVisibilityState) {
    visibility = next;
    document.dispatchEvent(new Event('visibilitychange'));
}

/** Lets the pending answers of the mocked fetch reach the hook. */
async function settle() {
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });
}

async function advance(ms: number) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

type Props = { enabled: boolean; processingIds: number[] };

function renderQueue(initial: Props, onSettled = vi.fn()) {
    const view = renderHook(
        (props: Props) => useSubmissionQueue({ ...props, problemId: PROBLEM, onSettled }),
        { initialProps: initial },
    );
    return { ...view, onSettled };
}

describe('useSubmissionQueue (R-09)', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mocks.fetchPendingSubmissions.mockReset();
        visibility = 'visible';
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => visibility,
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('reads the queue once for a signed-in student with nothing waiting', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([]));
        const { result } = renderQueue({ enabled: true, processingIds: [] });
        await settle();

        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
        // The queue is asked for this problem: its evaluator may have a queue of its own.
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledWith(PROBLEM);
        expect(result.current.pending?.queue).toEqual({ waiting: 12, etaSeconds: 140 });

        // No row waits, so nothing is asked again.
        await advance(60_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
    });

    it('asks nothing for a visitor', async () => {
        const { result } = renderQueue({ enabled: false, processingIds: [7] });
        await advance(60_000);

        expect(mocks.fetchPendingSubmissions).not.toHaveBeenCalled();
        expect(result.current.pending).toBeNull();
        act(() => result.current.refresh());
        expect(mocks.fetchPendingSubmissions).not.toHaveBeenCalled();
    });

    it('asks every 15 seconds while a row waits', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7, 3)]));
        const { result } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
        expect(result.current.pending?.submissions[0]).toMatchObject({ id: 7, position: 3 });

        await advance(14_999);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
        await advance(1);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(2);
        await advance(30_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(4);
    });

    it('stops while the tab is hidden and reads at once when it is shown again', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        renderQueue({ enabled: true, processingIds: [7] });
        await settle();
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);

        act(() => setVisibility('hidden'));
        await advance(120_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);

        act(() => setVisibility('visible'));
        await settle();
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(2);
        await advance(15_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(3);
    });

    it('does not start in a tab that opens in the background', async () => {
        visibility = 'hidden';
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        renderQueue({ enabled: true, processingIds: [7] });
        await advance(60_000);
        expect(mocks.fetchPendingSubmissions).not.toHaveBeenCalled();

        act(() => setVisibility('visible'));
        await settle();
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
    });

    it('stops with the page', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        const { unmount } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();
        unmount();

        await advance(120_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(1);
    });

    it('stops asking once no row waits, after one last read', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        const { rerender } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();

        mocks.fetchPendingSubmissions.mockResolvedValue(answer([], 3));
        rerender({ enabled: true, processingIds: [] });
        await settle();
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(2);

        await advance(60_000);
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(2);
    });

    it('asks for the list again, once, when a waiting submission leaves the queue', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7), waiting(8, 2)]));
        const { onSettled } = renderQueue({ enabled: true, processingIds: [7, 8] });
        await settle();
        expect(onSettled).not.toHaveBeenCalled();

        // Submission 7 was evaluated, but its websocket message never arrived.
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(8, 1)]));
        await advance(15_000);
        expect(onSettled).toHaveBeenCalledTimes(1);

        // The row still waits in the list; the list is not asked for it a second time.
        await advance(45_000);
        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('leaves a stuck submission alone: it is still waiting, only without a place', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(
            answer([{ ...waiting(7), position: null, etaSeconds: null }]),
        );
        const { result, onSettled } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();
        await advance(45_000);

        expect(result.current.pending?.submissions[0]).toMatchObject({ id: 7, position: null });
        expect(onSettled).not.toHaveBeenCalled();
    });

    it('recovers a row that was evaluated before the queue was ever read', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([]));
        const { onSettled } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();

        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('notices a submission of this problem that the list does not show', async () => {
        // Sent from Colab after the page loaded: in the queue, but not a row yet.
        mocks.fetchPendingSubmissions.mockResolvedValue(
            answer([waiting(7), waiting(21, 2), waiting(40, 3, 999)]),
        );
        const { onSettled } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();

        // Another problem's submission leaving the queue changes nothing here.
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7), waiting(21, 2)]));
        await advance(15_000);
        expect(onSettled).not.toHaveBeenCalled();

        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        await advance(15_000);
        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('forgets the places when the queue cannot be read', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7)]));
        const { result, onSettled } = renderQueue({ enabled: true, processingIds: [7] });
        await settle();
        expect(result.current.pending).not.toBeNull();

        mocks.fetchPendingSubmissions.mockResolvedValue(null);
        await advance(15_000);
        expect(result.current.pending).toBeNull();
        // A failed read says nothing about who left the queue.
        expect(onSettled).not.toHaveBeenCalled();
    });

    it('keeps only the newest answer', async () => {
        let answerFirst: (value: PendingSubmissions) => void = () => {};
        mocks.fetchPendingSubmissions.mockReturnValueOnce(
            new Promise<PendingSubmissions>((resolve) => {
                answerFirst = resolve;
            }),
        );
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([waiting(7), waiting(9, 2)]));
        const { result, rerender, onSettled } = renderQueue({ enabled: true, processingIds: [7] });

        // A new row appears before the first answer: the queue is read again for it.
        rerender({ enabled: true, processingIds: [7, 9] });
        await settle();
        expect(result.current.pending?.submissions).toHaveLength(2);

        // The first answer was taken before submission 9 existed; it must not undo it.
        await act(async () => {
            answerFirst(answer([waiting(7)]));
            await Promise.resolve();
        });
        expect(result.current.pending?.submissions).toHaveLength(2);
        expect(onSettled).not.toHaveBeenCalled();
    });

    it('reads again on request, as when the student picks a file', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(answer([], 2));
        const { result } = renderQueue({ enabled: true, processingIds: [] });
        await settle();

        mocks.fetchPendingSubmissions.mockResolvedValue(answer([], 30));
        act(() => result.current.refresh());
        await settle();

        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledTimes(2);
        expect(result.current.pending?.queue.waiting).toBe(30);
    });
});
