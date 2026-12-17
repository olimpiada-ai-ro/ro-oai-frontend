import type { Notification } from '@/lib/types';

type Listener = (notification: Notification) => void;

const listeners = new Set<Listener>();

/**
 * Tells the listener of every notification that arrives while the page is open, for a part of
 * the page that shows what the notification is about. Returns the function that ends it, ready
 * to be an effect's cleanup.
 *
 * Subscribing to the realtime channel instead would silence the bell: the channel has room for
 * one listener, and the last one takes it.
 */
export function onNotificationArrival(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** For the bell's provider, which receives the notifications. */
export function announceNotification(notification: Notification): void {
    listeners.forEach((listener) => listener(notification));
}
