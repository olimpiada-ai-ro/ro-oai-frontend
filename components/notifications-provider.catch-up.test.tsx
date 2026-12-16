/**
 * The bell after the live connection was gone. What was sent meanwhile never arrives, so the
 * bell showed it only once the site was loaded again.
 *
 * The connection itself is a stand-in, so that the real client decides when it is back.
 */
import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Notification } from '@/lib/types';
import messages from '@/locales/en.json';

const server = vi.hoisted(() => ({
    /** What GET /notifications answers, newest first. */
    stored: [] as Notification[],
    getNotifications: vi.fn(),
}));
const login = vi.hoisted(() => ({
    status: 'authenticated',
    data: { id: 'user-1', accessToken: 'token' } as { id: string; accessToken: string },
}));
const connection = vi.hoisted(() => ({
    clients: [] as {
        connect: () => void;
        listeners: Map<string, (message: { body: string }) => void>;
    }[],
}));
const elsewhere = vi.hoisted(() => ({ pollForAchievements: vi.fn(), fetchUnread: vi.fn() }));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));

vi.mock('@stomp/stompjs', () => ({
    Client: class {
        private readonly listeners = new Map<string, (message: { body: string }) => void>();
        constructor(private readonly options: { onConnect: () => void }) {
            connection.clients.push({
                connect: () => this.options.onConnect(),
                listeners: this.listeners,
            });
        }
        activate() {
            queueMicrotask(() => this.options.onConnect());
        }
        subscribe(destination: string, listener: (message: { body: string }) => void) {
            this.listeners.set(destination, listener);
        }
        async deactivate() {}
    },
}));
vi.mock('next-auth/react', () => ({ useSession: () => login }));
vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ authenticated: true, isProfileConfirmed: true }),
}));
vi.mock('@/components/achievements/achievement-notification-provider', () => ({
    useAchievementNotifications: () => elsewhere,
}));
vi.mock('@/components/comment-notification-provider', () => ({
    useCommentNotificationContext: () => elsewhere,
}));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/api', () => ({
    getNotifications: server.getNotifications,
    markNotificationAsRead: async () => {},
    markAllNotificationsAsRead: async () => {},
}));

let NotificationsProvider: (props: { children: ReactNode }) => ReactNode;
let useAppNotifications: () => { notifications: Notification[]; unreadCount: number };
let onNotificationArrival: (listener: (notification: Notification) => void) => () => void;

let lastId = 0;
function notification(type: Notification['type'] = 'COMPETITION_REMINDER'): Notification {
    const id = ++lastId;
    return {
        id,
        userId: 'user-1',
        type,
        title: `Notification ${id}`,
        message: 'Something happened.',
        relatedEntityType: null,
        relatedEntityId: null,
        isRead: false,
        createdAt: `2026-12-16T08:${String(id).padStart(2, '0')}:00`,
        readAt: null,
    };
}

/** Stored by the server while the page could not hear it. */
const sentUnheard = (...sent: Notification[]) => {
    server.stored = [...sent.reverse(), ...server.stored];
};
/** Pushed to the page while the connection works. */
function arrives(sent: Notification) {
    server.stored = [sent, ...server.stored];
    const listener = connection.clients.at(-1)!.listeners.get('/user/notifications/notifications')!;
    return act(async () =>
        listener({ body: JSON.stringify({ type: 'NOTIFICATION_NEW', payload: sent }) }),
    );
}
const connectionIsBack = () => act(async () => connection.clients.at(-1)!.connect());
const timesAsked = () => server.getNotifications.mock.calls.length;

function Bell() {
    const { notifications, unreadCount } = useAppNotifications();
    return (
        <>
            <output>{unreadCount}</output>
            <ol>
                {notifications.map(({ id, title }) => (
                    <li key={id}>{title}</li>
                ))}
            </ol>
        </>
    );
}

const page = () => (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Europe/Bucharest">
        <NotificationsProvider>
            <Bell />
        </NotificationsProvider>
    </NextIntlClientProvider>
);

async function openSite({ known = [notification()] }: { known?: Notification[] } = {}) {
    server.stored = [...known].reverse();
    const site = render(page());
    await waitFor(() => expect(connection.clients.at(-1)?.listeners.size).toBeGreaterThan(0));
    await waitFor(() => expect(bell()).toHaveLength(known.length));
    expect(timesAsked()).toBe(1);
    return site;
}

const bell = () => screen.queryAllByRole('listitem').map((item) => item.textContent);
const unread = () => Number(screen.getByRole('status').textContent);

describe('the bell after the connection was gone', () => {
    let visibility: DocumentVisibilityState;
    const told: Notification[] = [];

    const goAway = () => {
        visibility = 'hidden';
        return act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    };
    const comeBack = () => {
        visibility = 'visible';
        return act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    };
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    beforeEach(async () => {
        vi.resetModules();
        vi.useFakeTimers({ shouldAdvanceTime: true });
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
        connection.clients.length = 0;
        lastId = 0;
        told.length = 0;
        login.status = 'authenticated';
        login.data = { id: 'user-1', accessToken: 'token' };
        visibility = 'visible';
        vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
        server.getNotifications.mockImplementation(async () => server.stored);
        ({ NotificationsProvider, useAppNotifications } =
            await import('@/components/notifications-provider'));
        ({ onNotificationArrival } = await import('@/lib/realtime/notification-arrivals'));
        onNotificationArrival((arrived) => told.push(arrived));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
        vi.resetAllMocks();
    });

    it('adds what was sent meanwhile when the connection is back, without pop-ups', async () => {
        await openSite();
        const [second, third] = [notification(), notification()];
        sentUnheard(second, third);

        await connectionIsBack();
        await waitFor(() =>
            expect(bell()).toEqual(['Notification 3', 'Notification 2', 'Notification 1']),
        );
        expect(unread()).toBe(3);
        expect(timesAsked()).toBe(2);
        expect(toast.info).not.toHaveBeenCalled();
        // The rest of the page hears of them as of arrivals, the oldest first.
        expect(told.map(({ id }) => id)).toEqual([2, 3]);
    });

    it('asks for nothing more at the first connection', async () => {
        await openSite();
        await wait(1000);
        expect(timesAsked()).toBe(1);
    });

    it('adds a notification once, whether it arrives or is found first', async () => {
        await openSite();
        const found = notification();
        sentUnheard(found);
        await connectionIsBack();
        await waitFor(() => expect(bell()).toHaveLength(2));
        // The same one also comes over the connection, later.
        const listener = connection.clients
            .at(-1)!
            .listeners.get('/user/notifications/notifications')!;
        await act(async () =>
            listener({ body: JSON.stringify({ type: 'NOTIFICATION_NEW', payload: found }) }),
        );

        await arrives(notification());
        await connectionIsBack();
        await wait(500);
        expect(bell()).toEqual(['Notification 3', 'Notification 2', 'Notification 1']);
        expect(unread()).toBe(3);
        expect(told.map(({ id }) => id)).toEqual([2, 3]);
        expect(toast.info).toHaveBeenCalledOnce();
    });

    it('fetches a missed achievement or question the way a reload does', async () => {
        await openSite();
        sentUnheard(notification());
        await connectionIsBack();
        await waitFor(() => expect(bell()).toHaveLength(2));
        expect(elsewhere.pollForAchievements).not.toHaveBeenCalled();
        expect(elsewhere.fetchUnread).not.toHaveBeenCalled();

        sentUnheard(notification('NEW_ACHIEVEMENT'), notification('NEW_ACHIEVEMENT'));
        sentUnheard(notification('NEW_MODERATION'));
        await connectionIsBack();
        await waitFor(() => expect(bell()).toHaveLength(5));
        expect(elsewhere.pollForAchievements).toHaveBeenCalledOnce();
        expect(elsewhere.fetchUnread).toHaveBeenCalledOnce();
    });

    it('keeps what it shows when it cannot ask, and asks the next time', async () => {
        await openSite();
        sentUnheard(notification());
        server.getNotifications.mockRejectedValueOnce(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await connectionIsBack();
        await wait(500);
        expect(bell()).toEqual(['Notification 1']);
        expect(unread()).toBe(1);

        await connectionIsBack();
        await waitFor(() => expect(bell()).toEqual(['Notification 2', 'Notification 1']));
    });

    it('loads the whole list when the first load failed, telling nobody of old ones', async () => {
        server.getNotifications.mockRejectedValueOnce(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        server.stored = [notification(), notification()].reverse();
        render(page());
        await waitFor(() => expect(timesAsked()).toBe(1));
        await waitFor(() => expect(connection.clients.at(-1)?.listeners.size).toBeGreaterThan(0));
        expect(bell()).toEqual([]);

        await connectionIsBack();
        await waitFor(() => expect(bell()).toEqual(['Notification 2', 'Notification 1']));
        expect(unread()).toBe(2);
        expect(told).toEqual([]);
    });

    it('drops what it found for an account that is no longer signed in', async () => {
        const site = await openSite();
        sentUnheard(notification());
        let answer = () => {};
        server.getNotifications.mockImplementationOnce(() => {
            const known = server.stored;
            return new Promise((resolve) => {
                answer = () => resolve(known);
            });
        });
        await connectionIsBack();
        login.data = { id: 'user-2', accessToken: 'another token' };
        server.stored = [];
        site.rerender(page());
        await waitFor(() => expect(timesAsked()).toBe(3));

        await act(async () => answer());
        await wait(500);
        expect(bell()).toEqual([]);
        expect(told).toEqual([]);
    });

    it('asks for nothing once the site is closed', async () => {
        await openSite();
        const client = connection.clients.at(-1)!;
        cleanup();
        await act(async () => client.connect());
        await goAway();
        await wait(61_000);
        await comeBack();
        await wait(500);
        expect(timesAsked()).toBe(1);
    });

    // A connection can end without a word, as when a laptop sleeps.
    describe('for somebody who comes back', () => {
        it('catches up after a minute away or more', async () => {
            await openSite();
            await goAway();
            sentUnheard(notification());
            await wait(60_000);
            await comeBack();
            await waitFor(() => expect(bell()).toEqual(['Notification 2', 'Notification 1']));
            expect(toast.info).not.toHaveBeenCalled();
        });

        it('asks for nothing after a short look elsewhere', async () => {
            await openSite();
            await goAway();
            await wait(59_000);
            await comeBack();
            await goAway();
            await wait(30_000);
            await comeBack();
            await wait(500);
            expect(timesAsked()).toBe(1);
        });

        it('catches up when a page opened in the background is seen a minute later', async () => {
            visibility = 'hidden';
            await openSite();
            sentUnheard(notification());
            await wait(61_000);
            await comeBack();
            await waitFor(() => expect(bell()).toHaveLength(2));
        });
    });
});
