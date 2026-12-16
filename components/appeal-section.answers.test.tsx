/**
 * The committee answers an appeal while the round's page is open. The bell said "accepted" and
 * the page went on saying "Pending" until it was loaded again.
 *
 * The messages come from a stand-in for the connection itself, through the real bell: a
 * realtime channel has one listener, and the page must not take the bell's place.
 */
import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppealResponse } from '@/lib/api';
import type { CompetitionUserResponse, Problem } from '@/lib/types';
import messages from '@/locales/en.json';

const api = vi.hoisted(() => ({
    createAppeals: vi.fn(),
    getMyAppeals: vi.fn(),
    getNotifications: vi.fn(),
}));
const login = vi.hoisted(() => ({
    status: 'authenticated',
    data: { id: 'user-1', accessToken: 'token' },
}));
const connection = vi.hoisted(() => ({
    listeners: new Map<string, (message: { body: string }) => void>(),
    /** The connection comes back after it was lost. */
    reconnect: () => {},
}));
const otherCounts = vi.hoisted(() => ({ pollForAchievements: () => {}, fetchUnread: () => {} }));

vi.mock('@stomp/stompjs', () => ({
    Client: class {
        constructor(private readonly options: { onConnect: () => void }) {}
        activate() {
            connection.reconnect = () => this.options.onConnect();
            queueMicrotask(this.options.onConnect);
        }
        subscribe(destination: string, listener: (message: { body: string }) => void) {
            connection.listeners.set(destination, listener);
        }
        async deactivate() {
            connection.listeners.clear();
        }
    },
}));
vi.mock('next-auth/react', () => ({ useSession: () => login }));
vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ authenticated: true, isProfileConfirmed: true }),
}));
vi.mock('@/components/achievements/achievement-notification-provider', () => ({
    useAchievementNotifications: () => otherCounts,
}));
vi.mock('@/components/comment-notification-provider', () => ({
    useCommentNotificationContext: () => otherCounts,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api', () => api);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
}));

import { AppealSection } from '@/components/appeal-section';
import { NotificationsProvider, useAppNotifications } from '@/components/notifications-provider';

const t = messages.appeals;
const NOW = new Date('2026-12-16T10:00:00Z');
const ROUND = 38;
const TITLES: Record<number, string> = { 1: 'Iris', 2: 'Forests', 3: 'Rain' };
const ANSWER = 'Row 12 was graded with the wrong class.';

/** What the server has stored. */
let stored: AppealResponse[] = [];
/** What the server has in the participant's bell. */
let inTheBell: object[] = [];

function appeal(problemId: number, explanation = 'The answer key is wrong.'): AppealResponse {
    return {
        id: 100 + problemId,
        competitionId: ROUND,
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

/** The committee's review is stored; nobody has heard of it yet. */
function review(problemId: number, status: AppealResponse['status'] = 'ACCEPTED') {
    stored = stored.map((row) =>
        row.problemId === problemId ? { ...row, status, adminResponse: ANSWER } : row,
    );
}

let lastNotification = 0;
function receive({ type = 'APPEAL_REVIEWED', relatedEntityId = ROUND } = {}) {
    const payload = { id: ++lastNotification, type, relatedEntityId, title: 'New', message: 'New' };
    connection.listeners.get('/user/notifications/notifications')!({
        body: JSON.stringify({ type: 'NOTIFICATION_NEW', payload }),
    });
}
const notify = (about?: Parameters<typeof receive>[0]) => act(async () => receive(about));

/** Holds back what the server answers to the next request, until the returned function is called. */
function holdNextAnswer() {
    let deliver = () => {};
    api.getMyAppeals.mockImplementationOnce(() => {
        const known = stored;
        return new Promise((resolve) => {
            deliver = () => resolve(known);
        });
    });
    return () => deliver();
}

function Bell() {
    return <output>{useAppNotifications().unreadCount}</output>;
}

async function showPage({ appealed = [1, 2] } = {}) {
    stored = appealed.map((problemId) => appeal(problemId));
    const competition = {
        id: ROUND,
        name: 'Winter-Warmup',
        joined: true,
        hasAppeal: true,
        appealDeadline: '2026-12-16T12:00:00Z',
        problems: [1, 2, 3].map(
            (id) => ({ id, title: TITLES[id], lastAttemptedScore: 40 }) as Problem,
        ),
    } as CompetitionUserResponse;
    const site = (page: ReactNode) => (
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Europe/Bucharest">
            <NotificationsProvider>
                <Bell />
                {page}
            </NotificationsProvider>
        </NextIntlClientProvider>
    );
    const { rerender } = render(site(<AppealSection competition={competition} />));
    await waitFor(() => expect(connection.listeners.size).toBeGreaterThan(0));
    return {
        drawAgain: () => rerender(site(<AppealSection competition={competition} />)),
        leaveForAnotherPage: () => rerender(site(null)),
    };
}

const rows = () => screen.queryAllByRole('article', { hidden: true }).map((row) => row.textContent);
const dialog = () => screen.queryByRole('dialog');
const timesAsked = () => api.getMyAppeals.mock.calls.length;

async function showPageWithAppeals(who?: { appealed: number[] }) {
    const page = await showPage(who);
    await waitFor(() => expect(rows()).toHaveLength(stored.length));
    expect(timesAsked()).toBe(1);
    return page;
}

/** Anything the page was going to ask for by now, it has asked for. */
const giveItTime = () => act(() => vi.advanceTimersByTimeAsync(500));

describe('an open page while the committee answers', () => {
    let user: ReturnType<typeof userEvent.setup>;
    let visibility: DocumentVisibilityState;

    async function goAway() {
        visibility = 'hidden';
        await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    }
    async function comeBack() {
        visibility = 'visible';
        await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    }
    const online = () => act(async () => void window.dispatchEvent(new Event('online')));
    async function writeAnotherAppeal(text: string) {
        await user.click(screen.getByRole('button', { name: t.appealOther }));
        await user.click(screen.getByRole('button', { name: 'Rain (40p)' }));
        await user.type(screen.getByRole('textbox'), text);
    }

    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
        user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        visibility = 'visible';
        login.status = 'authenticated';
        vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
        api.getMyAppeals.mockImplementation(async () => stored);
        inTheBell = [];
        api.getNotifications.mockImplementation(async () => inTheBell);
        api.createAppeals.mockImplementation(
            async (_round: number, drafts: { problemId: number; explanation: string }[]) => {
                const sent = drafts.map((draft) => appeal(draft.problemId, draft.explanation));
                stored = [...stored, ...sent];
                return sent;
            },
        );
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
        vi.resetAllMocks();
    });

    it('shows the answer when its notification arrives, and the bell has it too', async () => {
        await showPageWithAppeals();
        await user.click(screen.getByRole('button', { name: /^Forests/ }));
        const deliver = holdNextAnswer();

        review(2);
        await notify();

        // Nothing is taken away while the page asks.
        expect(timesAsked()).toBe(2);
        expect(rows()).toEqual(['IrisPending', 'ForestsPendingThe answer key is wrong.']);
        expect(screen.getByRole('status')).toHaveTextContent('1');

        await act(async () => deliver());
        const answer = `${t.committeeResponse}${ANSWER}`;
        expect(rows()).toEqual(['IrisPending', `ForestsAcceptedThe answer key is wrong.${answer}`]);
        expect(screen.getByRole('button', { name: /^Forests/ })).toHaveAttribute(
            'aria-expanded',
            'true',
        );
        await giveItTime();
        expect(timesAsked()).toBe(2);
    });

    it('shows an answer that was sent while the connection was gone', async () => {
        await showPageWithAppeals();
        review(2);
        inTheBell = [{ id: 900, type: 'APPEAL_REVIEWED', relatedEntityId: ROUND, isRead: false }];

        await act(async () => connection.reconnect());
        await waitFor(() => expect(rows()).toEqual(['IrisPending', 'ForestsAccepted']));
        expect(screen.getByRole('status')).toHaveTextContent('1');
    });

    it('follows an answer that the committee changes', async () => {
        await showPageWithAppeals({ appealed: [1] });
        review(1, 'REJECTED');
        await notify();
        await waitFor(() => expect(rows()).toEqual(['IrisRejected']));

        review(1, 'ACCEPTED');
        await notify();
        await waitFor(() => expect(rows()).toEqual(['IrisAccepted']));
        expect(timesAsked()).toBe(3);
    });

    it('asks by itself, so it asks in the background', async () => {
        await showPageWithAppeals();
        expect(api.getMyAppeals).toHaveBeenLastCalledWith(ROUND);

        await notify();
        expect(api.getMyAppeals).toHaveBeenLastCalledWith(ROUND, { background: true });
    });

    it.each([
        ['about another round', { relatedEntityId: ROUND + 1 }],
        ['about something else', { type: 'COMPETITION_RECAP' }],
    ])('does not ask for a notification %s', async (_about, notification) => {
        await showPageWithAppeals();
        await notify(notification);
        await giveItTime();

        expect(screen.getByRole('status')).toHaveTextContent('1');
        expect(timesAsked()).toBe(1);
    });

    it('no longer asks once the page is left', async () => {
        const { leaveForAnotherPage } = await showPageWithAppeals();
        leaveForAnotherPage();

        await notify();
        await comeBack();
        await online();
        await giveItTime();
        expect(screen.getByRole('status')).toHaveTextContent('1');
        expect(timesAsked()).toBe(1);
    });

    it('asks again for an answer that comes while the page is still loading', async () => {
        const deliver = holdNextAnswer();
        await showPage();
        await waitFor(() => expect(timesAsked()).toBe(1));

        review(2);
        await notify();
        expect(timesAsked()).toBe(1);

        await act(async () => deliver());
        await waitFor(() => expect(rows()).toEqual(['IrisPending', 'ForestsAccepted']));
        expect(timesAsked()).toBe(2);
    });

    it('shows the last of two answers, whichever request ends first', async () => {
        await showPageWithAppeals();
        review(1);
        const deliverFirst = holdNextAnswer();
        await notify();
        review(2);
        await notify();
        await waitFor(() => expect(rows()).toEqual(['IrisAccepted', 'ForestsAccepted']));

        await act(async () => deliverFirst());
        await giveItTime();
        expect(rows()).toEqual(['IrisAccepted', 'ForestsAccepted']);
        expect(timesAsked()).toBe(3);
    });

    it('does not lose an answer that arrives just as the one before is shown', async () => {
        await showPageWithAppeals();
        review(1);
        const deliverFirst = holdNextAnswer();
        await notify();
        review(2);
        // Both before the page is drawn again.
        await act(async () => {
            receive();
            deliverFirst();
        });
        await waitFor(() => expect(rows()).toEqual(['IrisAccepted', 'ForestsAccepted']));
        expect(timesAsked()).toBe(3);
    });

    it('leaves it to "Try again" when the appeals could not be loaded', async () => {
        api.getMyAppeals.mockRejectedValueOnce(new Error('offline'));
        await showPage();
        await screen.findByRole('alert');
        review(2);
        await notify();
        await giveItTime();
        expect(screen.getByRole('alert')).toBeVisible();
        expect(timesAsked()).toBe(1);

        await user.click(screen.getByRole('button', { name: t.retry }));
        await waitFor(() => expect(rows()).toEqual(['IrisPending', 'ForestsAccepted']));
    });

    it('keeps what it shows when it cannot ask, and asks at the next occasion', async () => {
        await showPageWithAppeals();
        review(1);
        api.getMyAppeals.mockRejectedValueOnce(new Error('offline'));
        await notify();
        await giveItTime();
        expect(rows()).toEqual(['IrisPending', 'ForestsPending']);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(timesAsked()).toBe(2);

        await comeBack();
        await waitFor(() => expect(rows()).toEqual(['IrisAccepted', 'ForestsPending']));
    });

    describe('in which somebody writes another appeal', () => {
        it('leaves the window alone, and shows the answer when it is closed', async () => {
            await showPageWithAppeals();
            await writeAnotherAppeal('My file was read');

            review(2);
            await notify();
            await giveItTime();
            expect(timesAsked()).toBe(1);
            expect(screen.getByRole('textbox')).toHaveValue('My file was read');
            expect(screen.getByRole('textbox')).toHaveFocus();

            await user.click(screen.getByRole('button', { name: t.cancel }));
            await user.click(screen.getByRole('button', { name: t.discard }));
            await waitFor(() => expect(rows()).toEqual(['IrisPending', 'ForestsAccepted']));
            expect(timesAsked()).toBe(2);

            // Once is enough: the next window that closes has nothing to ask for.
            await user.click(screen.getByRole('button', { name: t.appealOther }));
            await user.click(screen.getByRole('button', { name: t.cancel }));
            await giveItTime();
            expect(timesAsked()).toBe(2);
        });

        it('lets the window go to its end when the appeal is sent', async () => {
            await showPageWithAppeals();
            await writeAnotherAppeal('My file was read with commas.');
            await user.click(screen.getByRole('button', { name: 'Submit appeal' }));
            expect(await screen.findByRole('dialog', { name: t.successTitle })).toBeVisible();

            review(1);
            await notify();
            await giveItTime();
            expect(dialog()).toBeVisible();
            expect(timesAsked()).toBe(1);

            await act(() => vi.advanceTimersByTimeAsync(1200));
            expect(dialog()).toBeNull();
            await waitFor(() =>
                expect(rows()).toEqual(['IrisAccepted', 'ForestsPending', 'RainPending']),
            );
        });

        it('keeps appeals that were sent together in their places', async () => {
            await showPageWithAppeals({ appealed: [1] });
            // The server got the second one first.
            api.createAppeals.mockImplementationOnce(async () => {
                const sent = [
                    { ...appeal(2), id: 202 },
                    { ...appeal(3), id: 201 },
                ];
                stored = [...stored, sent[1], sent[0]];
                return sent;
            });
            await user.click(screen.getByRole('button', { name: t.appealOther }));
            await user.click(screen.getByRole('button', { name: 'Select all (2)' }));
            for (const reason of screen.getAllByRole('textbox')) {
                await user.type(reason, 'The answer key is wrong.');
            }
            await user.click(screen.getByRole('button', { name: 'Submit 2 appeals' }));
            await act(() => vi.advanceTimersByTimeAsync(1200));
            await waitFor(() =>
                expect(rows()).toEqual(['IrisPending', 'RainPending', 'ForestsPending']),
            );

            review(1);
            await notify();
            await waitFor(() =>
                expect(rows()).toEqual(['IrisAccepted', 'RainPending', 'ForestsPending']),
            );
        });

        it('drops an answer that was on its way when the window opened, and asks again', async () => {
            await showPageWithAppeals();
            review(2);
            const deliver = holdNextAnswer();
            await notify();
            await writeAnotherAppeal('My file was read with commas.');
            await user.click(screen.getByRole('button', { name: 'Submit appeal' }));
            await act(() => vi.advanceTimersByTimeAsync(1200));

            // It was asked for before the third appeal was sent, and does not know it.
            await act(async () => deliver());
            await waitFor(() =>
                expect(rows()).toEqual(['IrisPending', 'ForestsAccepted', 'RainPending']),
            );
        });

        it('shows the answer too after the deadline has closed the window', async () => {
            await showPageWithAppeals();
            await writeAnotherAppeal('My file was read');
            await act(() => vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000));
            expect(dialog()).toBeNull();

            review(2);
            await notify();
            await waitFor(() => expect(rows()).toEqual(['IrisPending', 'ForestsAccepted']));
        });

        it('shows every appeal once when the deadline passes while the last is sent', async () => {
            await showPageWithAppeals();
            await writeAnotherAppeal('My file was read with commas.');
            let confirm = () => {};
            api.createAppeals.mockImplementationOnce(() => {
                const sent = [appeal(3, 'My file was read with commas.')];
                stored = [...stored, ...sent];
                return new Promise((resolve) => {
                    confirm = () => resolve(sent);
                });
            });
            await user.click(screen.getByRole('button', { name: 'Submit appeal' }));
            await act(() => vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000));
            expect(dialog()).toBeNull();

            review(1);
            await notify();
            await giveItTime();
            await act(async () => confirm());
            await act(() => vi.advanceTimersByTimeAsync(1200));
            await waitFor(() =>
                expect(rows()).toEqual(['IrisAccepted', 'ForestsPending', 'RainPending']),
            );
        });
    });

    // What is sent while nobody can hear it is not sent again.
    describe('for somebody who comes back', () => {
        it('asks when the page is seen again, as long as an appeal waits', async () => {
            await showPageWithAppeals({ appealed: [1] });
            await goAway();
            review(1);
            await giveItTime();
            expect(timesAsked()).toBe(1);

            await comeBack();
            await waitFor(() => expect(rows()).toEqual(['IrisAccepted']));
            expect(timesAsked()).toBe(2);

            await goAway();
            await comeBack();
            await giveItTime();
            expect(timesAsked()).toBe(2);
        });

        it('asks when the connection is back', async () => {
            await showPageWithAppeals({ appealed: [1] });
            review(1);
            await online();
            await waitFor(() => expect(rows()).toEqual(['IrisAccepted']));

            await online();
            await giveItTime();
            expect(timesAsked()).toBe(2);
        });

        it('asks nothing for somebody who has signed out in another tab', async () => {
            const { drawAgain } = await showPageWithAppeals({ appealed: [1] });
            login.status = 'unauthenticated';
            drawAgain();

            await comeBack();
            await giveItTime();
            expect(rows()).toEqual(['IrisPending']);
            expect(timesAsked()).toBe(1);
        });
    });
});
