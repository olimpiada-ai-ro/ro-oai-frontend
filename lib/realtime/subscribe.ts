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
 */
export function subscribeRealtime(
    channel: RealtimeChannel,
    callback: (message: IMessage) => void,
    token: string,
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
            release = subscribe(callback, token);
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
