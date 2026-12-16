import type { IMessage } from '@stomp/stompjs';

/** The signed-in user's realtime channels; every destination is per user. */
export type RealtimeChannel = 'submissions' | 'notifications' | 'disqualification' | 'antiCheat';

type Release = () => void;

/**
 * Subscribes to one of the signed-in user's realtime channels and returns the function that
 * ends the subscription, ready to be an effect's cleanup.
 *
 * The STOMP client is loaded with the first subscription, so a visitor who is not signed in
 * never downloads it (Q-11). Ending the subscription before the client has loaded cancels it.
 *
 * `onReconnect` is called each time the connection comes back after it was lost: what was sent
 * in between never arrives, and has to be asked for.
 */
export function subscribeRealtime(
    channel: RealtimeChannel,
    callback: (message: IMessage) => void,
    token: string,
    onReconnect?: () => void,
): Release {
    let active = true;
    let release: Release | undefined;

    void import('@/lib/realtime/stomp-client')
        .then((client) => {
            if (!active) return;
            const subscribe = {
                submissions: client.setSubmissionsCallback,
                notifications: client.setNotificationsCallback,
                disqualification: client.setDisqualificationCallback,
                antiCheat: client.setAntiCheatCallback,
            }[channel];
            const releaseChannel = subscribe(callback, token);
            const releaseReconnect = onReconnect && client.onReconnect(onReconnect);
            release = () => {
                releaseChannel();
                releaseReconnect?.();
            };
        })
        .catch((error) => {
            console.error('[WS] Could not load the realtime client', error);
        });

    return () => {
        active = false;
        release?.();
        release = undefined;
    };
}
