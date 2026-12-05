import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import { SubmissionQueueNotice, SubmissionQueuePosition } from '@/components/submission-queue';
import type { PendingSubmission, PendingSubmissions } from '@/lib/submission-queue';

function waiting(overrides: Partial<PendingSubmission> = {}): PendingSubmission {
    return {
        id: 99123,
        problemId: 203,
        problemTitle: 'Roboți în labirint',
        status: 'PROCESSING',
        submittedAt: '2026-12-04T10:15:30Z',
        queuedAt: '2026-12-04T10:15:30Z',
        position: 3,
        etaSeconds: 95,
        ...overrides,
    };
}

function queue(
    submissions: PendingSubmission[],
    waitingCount: number,
    etaSeconds: number | null = 140,
): PendingSubmissions {
    return { submissions, queue: { waiting: waitingCount, etaSeconds } };
}

function renderRo(ui: React.ReactElement) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            {ui}
        </NextIntlClientProvider>,
    );
}

describe('a waiting row of the submissions list (R-09)', () => {
    it('shows the place in the queue and the estimated wait', () => {
        renderRo(<SubmissionQueuePosition pending={waiting()} />);
        expect(screen.getByText('Locul 3 în coadă · aproximativ 2 minute')).toBeInTheDocument();
    });

    it('shows only the place when the wait cannot be estimated', () => {
        renderRo(<SubmissionQueuePosition pending={waiting({ etaSeconds: null })} />);
        expect(screen.getByText('Locul 3 în coadă')).toBeInTheDocument();
    });

    it('keeps the plain text while the queue does not list the submission', () => {
        renderRo(<SubmissionQueuePosition pending={undefined} />);
        expect(screen.getByText('Se evaluează...')).toBeInTheDocument();
    });

    it('keeps the plain text for a stuck submission, which has no place', () => {
        // After more than six hours the server sends neither a place nor a wait.
        const { container } = renderRo(
            <SubmissionQueuePosition pending={waiting({ position: null, etaSeconds: null })} />,
        );
        expect(screen.getByText('Se evaluează...')).toBeInTheDocument();
        expect(container).not.toHaveTextContent('Locul');
        expect(container).not.toHaveTextContent('aproximativ');
    });

    it('says it in English', () => {
        render(
            <NextIntlClientProvider locale="en" messages={enMessages} timeZone="Europe/Bucharest">
                <SubmissionQueuePosition pending={waiting({ position: 1, etaSeconds: 20 })} />
            </NextIntlClientProvider>,
        );
        expect(screen.getByText('Place 1 in the queue · about 20 seconds')).toBeInTheDocument();
    });
});

describe('what a student reads before sending a solution (R-09)', () => {
    // 13:55 in Romania, five minutes before a round that ends at 14:00.
    const closeAt = '2026-12-04T11:55:00Z';

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the wait a new submission would have when none of theirs waits', () => {
        renderRo(<SubmissionQueueNotice problemId={203} closeAt={null} pending={queue([], 12)} />);
        expect(screen.getByRole('status')).toHaveTextContent(
            'Coada de evaluare: aproximativ 2 minute',
        );
    });

    it('counts the waiting submissions when the wait cannot be estimated', () => {
        renderRo(
            <SubmissionQueueNotice problemId={203} closeAt={null} pending={queue([], 12, null)} />,
        );
        expect(screen.getByRole('status')).toHaveTextContent(
            'Coada de evaluare: 12 trimiteri în așteptare',
        );
    });

    it('still shows it while a submission of theirs waits for another problem', () => {
        // That one has its place in its own problem's queue, which may be another queue.
        renderRo(
            <SubmissionQueueNotice
                problemId={203}
                closeAt={null}
                pending={queue([waiting({ problemId: 999 })], 12)}
            />,
        );
        expect(screen.getByRole('status')).toHaveTextContent(
            'Coada de evaluare: aproximativ 2 minute',
        );
    });

    it('still shows it when their only submission here is stuck, not queued', () => {
        renderRo(
            <SubmissionQueueNotice
                problemId={203}
                closeAt={null}
                pending={queue([waiting({ position: null, etaSeconds: null })], 12)}
            />,
        );
        expect(screen.getByRole('status')).toHaveTextContent(
            'Coada de evaluare: aproximativ 2 minute',
        );
    });

    it('says nothing about the queue while one of their submissions waits in it', () => {
        const { container } = renderRo(
            <SubmissionQueueNotice
                problemId={203}
                closeAt={null}
                pending={queue([waiting()], 12)}
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it('says nothing when the queue is empty or unknown', () => {
        const empty = renderRo(
            <SubmissionQueueNotice problemId={203} closeAt={null} pending={queue([], 0)} />,
        );
        expect(empty.container).toBeEmptyDOMElement();
        const unknown = renderRo(
            <SubmissionQueueNotice problemId={203} closeAt={null} pending={null} />,
        );
        expect(unknown.container).toBeEmptyDOMElement();
    });

    it('says when the round stops taking submissions, in Romanian time', () => {
        renderRo(<SubmissionQueueNotice problemId={203} closeAt={closeAt} pending={null} />);
        expect(screen.getByRole('status')).toHaveTextContent(
            'Trimiterile se închid la 13:55, ora României.',
        );
    });

    it('says that submissions are closed once that time has passed', () => {
        vi.setSystemTime(new Date('2026-12-04T11:56:00Z'));
        renderRo(
            <SubmissionQueueNotice problemId={203} closeAt={closeAt} pending={queue([], 12)} />,
        );

        const notice = screen.getByRole('status');
        expect(notice).toHaveTextContent('Trimiterile s-au închis la 13:55, ora României.');
        expect(notice).toHaveTextContent(
            'În ultimele cinci minute ale rundei nu se mai primesc soluții.',
        );
        expect(notice).not.toHaveTextContent('Trimiterile se închid');
    });

    it('changes the text at the closing time while the page stays open', () => {
        vi.setSystemTime(new Date('2026-12-04T11:54:30Z'));
        renderRo(<SubmissionQueueNotice problemId={203} closeAt={closeAt} pending={null} />);
        expect(screen.getByRole('status')).toHaveTextContent('Trimiterile se închid la 13:55');

        act(() => {
            vi.advanceTimersByTime(29_000);
        });
        expect(screen.getByRole('status')).toHaveTextContent('Trimiterile se închid la 13:55');

        act(() => {
            vi.advanceTimersByTime(1_000);
        });
        expect(screen.getByRole('status')).toHaveTextContent('Trimiterile s-au închis la 13:55');
    });

    it('waits for a closing time that is further away than a browser timer reaches', () => {
        // Hosted rounds may last months; a timer longer than about 25 days fires at once.
        const farAway = '2027-03-01T10:00:00Z';
        const timers = vi.spyOn(globalThis, 'setTimeout');
        renderRo(<SubmissionQueueNotice problemId={203} closeAt={farAway} pending={null} />);

        const delays = timers.mock.calls.map(([, delay]) => Number(delay ?? 0));
        expect(delays).toContain(2 ** 31 - 1);
        expect(Math.max(...delays)).toBe(2 ** 31 - 1);
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(screen.getByRole('status')).toHaveTextContent(
            /Trimiterile se închid la 1 mar\b.*12:00, ora României\./,
        );
        timers.mockRestore();
    });
});
