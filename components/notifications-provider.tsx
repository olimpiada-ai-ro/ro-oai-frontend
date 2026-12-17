'use client';

import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { useCompetitionData } from '@/components/competition-data-provider';
import { withSonnerToast } from '@/lib/lazy-toast';
import type { Notification } from '@/lib/types';
import { getNotifications, markAllNotificationsAsRead, markNotificationAsRead } from '@/lib/api';
import type { IMessage } from '@stomp/stompjs';
import { announceNotification } from '@/lib/realtime/notification-arrivals';
import { subscribeRealtime } from '@/lib/realtime/subscribe';
import { useAchievementNotifications } from '@/components/achievements/achievement-notification-provider';
import { useCommentNotificationContext } from '@/components/comment-notification-provider';
import { OwnDirection } from '@/components/own-direction';

interface NotificationsContextValue {
    notifications: Notification[];
    unreadCount: number;
    isLoading: boolean;
    error: Error | null;
    markAsRead: (notificationId: number) => Promise<void>;
    markAllAsRead: () => Promise<void>;
    refresh: () => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/**
 * Away from the page for this long, the bell asks for what it missed, even if the live connection
 * seems fine: a frozen page, as on a locked phone, hears nothing; a connection that ended without
 * a word is noticed only after 20 s of silence, and not at all while the server sends no
 * heartbeats; and a message can be lost between the backend's servers.
 */
const AWAY_LONG_ENOUGH_MS = 60_000;

const newestFirst = (one: Notification, other: Notification) => other.id - one.id;

export function useAppNotifications(): NotificationsContextValue {
    const ctx = useContext(NotificationsContext);
    if (!ctx) {
        throw new Error('useAppNotifications must be used within NotificationsProvider');
    }
    return ctx;
}

interface NotificationsProviderProps {
    children: React.ReactNode;
}

/**
 * Global notifications provider based on previous useNotifications hook logic.
 * Keeps a single source of truth for notifications/unread count across the app.
 */
export function NotificationsProvider({ children }: NotificationsProviderProps) {
    const { data: session, status } = useSession();
    const t = useTranslations('notifications');
    const { authenticated, isProfileConfirmed } = useCompetitionData();
    const isUsernameMissing = authenticated && !isProfileConfirmed;
    const userKey =
        status === 'authenticated'
            ? String((session as any)?.id ?? session?.user?.email ?? 'authenticated')
            : null;

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<Error | null>(null);
    const requestVersionRef = useRef(0);
    const activeUserRef = useRef<string | null>(userKey);
    const notificationIdsRef = useRef<Set<number>>(new Set());
    /** The list was loaded once for this account, so what is not in it is new. */
    const loadedRef = useRef(false);

    const { pollForAchievements } = useAchievementNotifications();
    const { fetchUnread } = useCommentNotificationContext();

    useEffect(() => {
        activeUserRef.current = userKey;
        requestVersionRef.current += 1;
        notificationIdsRef.current.clear();
        loadedRef.current = false;
        setNotifications([]);
        setUnreadCount(0);
        setIsLoading(false);
        setError(null);
    }, [userKey]);

    const fetchNotifications = useCallback(async () => {
        if (status !== 'authenticated' || isUsernameMissing || !userKey) return;
        const requestVersion = ++requestVersionRef.current;
        try {
            setIsLoading(true);
            setError(null);
            const data = await getNotifications();
            if (requestVersion !== requestVersionRef.current) return;
            notificationIdsRef.current = new Set(data.map((notification) => notification.id));
            loadedRef.current = true;
            setNotifications(data);
            setUnreadCount(data.filter((n) => !n.isRead).length);
        } catch (err) {
            if (requestVersion !== requestVersionRef.current) return;
            console.error('Error fetching notifications:', err);
            setError(err instanceof Error ? err : new Error('Failed to fetch notifications'));
        } finally {
            if (requestVersion === requestVersionRef.current) setIsLoading(false);
        }
    }, [status, isUsernameMissing, userKey]);

    const markAsRead = useCallback(
        async (notificationId: number) => {
            const actionUser = userKey;
            try {
                await markNotificationAsRead(notificationId);
                if (activeUserRef.current !== actionUser) return;
                setNotifications((prev) =>
                    prev.map((n) =>
                        n.id === notificationId
                            ? { ...n, isRead: true, readAt: new Date().toISOString() }
                            : n,
                    ),
                );
                setUnreadCount((prev) => Math.max(0, prev - 1));
            } catch (err) {
                if (activeUserRef.current !== actionUser) return;
                console.error('Error marking notification as read:', err);
                withSonnerToast((toast) => toast.error(t('error')));
            }
        },
        [t, userKey],
    );

    const markAllAsRead = useCallback(async () => {
        const actionUser = userKey;
        try {
            await markAllNotificationsAsRead();
            if (activeUserRef.current !== actionUser) return;
            const now = new Date().toISOString();
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: now })));
            setUnreadCount(0);
            withSonnerToast((toast) => toast.success(t('markAllRead')));
        } catch (err) {
            if (activeUserRef.current !== actionUser) return;
            console.error('Error marking all notifications as read:', err);
            withSonnerToast((toast) => toast.error(t('error')));
        }
    }, [t, userKey]);

    /**
     * Adds what was sent while the page could not hear it. It comes without pop-ups, as what was
     * sent while the site was closed; the rest of the page is told of it as of an arrival.
     */
    const catchUp = useCallback(async () => {
        if (status !== 'authenticated' || isUsernameMissing || !userKey) return;
        if (!loadedRef.current) return fetchNotifications();
        const user = userKey;
        let found: Notification[];
        try {
            found = await getNotifications();
        } catch (err) {
            console.error('Error catching up on notifications:', err);
            return;
        }
        if (activeUserRef.current !== user) return;
        const missed = found
            .filter(({ id }) => !notificationIdsRef.current.has(id))
            .sort(newestFirst);
        if (missed.length === 0) return;
        missed.forEach(({ id }) => notificationIdsRef.current.add(id));
        setNotifications((shown) => [...missed, ...shown].sort(newestFirst));
        setUnreadCount((count) => count + missed.filter(({ isRead }) => !isRead).length);
        if (missed.some(({ type }) => type === 'NEW_ACHIEVEMENT')) pollForAchievements();
        if (missed.some(({ type }) => type === 'NEW_MODERATION')) fetchUnread();
        [...missed].reverse().forEach(announceNotification);
    }, [status, isUsernameMissing, userKey, fetchNotifications, pollForAchievements, fetchUnread]);

    // Initial fetch
    useEffect(() => {
        void fetchNotifications();
    }, [fetchNotifications]);

    // Somebody who comes back after a while may have a connection that ended without a word.
    useEffect(() => {
        if (status !== 'authenticated' || isUsernameMissing) return;
        let awaySince = document.visibilityState === 'hidden' ? Date.now() : null;
        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                if (awaySince === null) awaySince = Date.now();
                return;
            }
            if (awaySince !== null && Date.now() - awaySince >= AWAY_LONG_ENOUGH_MS) void catchUp();
            awaySince = null;
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }, [status, isUsernameMissing, catchUp]);

    // WebSocket subscription for new notifications (shared STOMP client)
    useEffect(() => {
        if (status !== 'authenticated' || isUsernameMissing) return;
        const token = (session as any)?.accessToken as string | undefined;
        if (!token) return;

        return subscribeRealtime(
            'notifications',
            (message: IMessage) => {
                try {
                    const body = JSON.parse(message.body);
                    const incoming: Notification = body.payload;
                    if (incoming && body.type === 'NOTIFICATION_NEW') {
                        if (notificationIdsRef.current.has(incoming.id)) return;
                        notificationIdsRef.current.add(incoming.id);
                        setNotifications((prev) => [incoming, ...prev]);
                        setUnreadCount((c) => c + 1);
                        if (incoming.type === 'NEW_ACHIEVEMENT') {
                            pollForAchievements();
                        } else if (incoming.type === 'NEW_MODERATION') {
                            fetchUnread();
                            withSonnerToast((toast) =>
                                toast.info(<OwnDirection>{incoming.title}</OwnDirection>, {
                                    description: <OwnDirection>{incoming.message}</OwnDirection>,
                                    duration: 5000,
                                }),
                            );
                        } else {
                            withSonnerToast((toast) =>
                                toast.info(<OwnDirection>{incoming.title}</OwnDirection>, {
                                    description: <OwnDirection>{incoming.message}</OwnDirection>,
                                    duration: 5000,
                                }),
                            );
                        }
                        announceNotification(incoming);
                    }
                } catch (e) {
                    console.error('Error handling WS notification message', e);
                }
            },
            token,
            () => void catchUp(),
        );
    }, [status, isUsernameMissing, session, pollForAchievements, fetchUnread, catchUp]);

    const value = useMemo<NotificationsContextValue>(
        () => ({
            notifications,
            unreadCount,
            isLoading,
            error,
            markAsRead,
            markAllAsRead,
            refresh: fetchNotifications,
        }),
        [
            notifications,
            unreadCount,
            isLoading,
            error,
            markAsRead,
            markAllAsRead,
            fetchNotifications,
        ],
    );

    return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
