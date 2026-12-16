/**
 * What the page is told when its live connection comes back. Whatever was sent while there was
 * none never arrives, so whoever shows it has to ask for it.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const stomp = vi.hoisted(() => ({ clients: [] as { connect: () => void }[] }));

vi.mock('@stomp/stompjs', () => ({
    Client: class {
        constructor(private readonly options: { onConnect: () => void }) {
            stomp.clients.push({ connect: () => this.options.onConnect() });
        }
        activate() {}
        subscribe() {}
        async deactivate() {}
    },
}));

beforeEach(() => {
    vi.resetModules();
    stomp.clients.length = 0;
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

const load = () => import('@/lib/realtime/stomp-client');
const lastClient = () => stomp.clients.at(-1)!;

it('says nothing at the first connection, and each time the connection comes back', async () => {
    const client = await load();
    const listener = vi.fn();
    client.onReconnect(listener);
    client.setNotificationsCallback(() => {}, 'token');

    lastClient().connect();
    expect(listener).not.toHaveBeenCalled();

    lastClient().connect();
    lastClient().connect();
    expect(listener).toHaveBeenCalledTimes(2);
});

it('counts a connection made anew for another token', async () => {
    const client = await load();
    const listener = vi.fn();
    client.onReconnect(listener);
    client.setNotificationsCallback(() => {}, 'token');
    lastClient().connect();

    client.setNotificationsCallback(() => {}, 'a newer token');
    expect(stomp.clients).toHaveLength(2);
    lastClient().connect();
    expect(listener).toHaveBeenCalledOnce();
});

it('stops telling a listener that stopped, and goes on after one that fails', async () => {
    const client = await load();
    const failing = vi.fn(() => {
        throw new Error('broken');
    });
    const stopped = vi.fn();
    const listening = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    client.onReconnect(failing);
    const stop = client.onReconnect(stopped);
    client.onReconnect(listening);
    client.setNotificationsCallback(() => {}, 'token');
    lastClient().connect();

    stop();
    lastClient().connect();
    expect(failing).toHaveBeenCalledOnce();
    expect(stopped).not.toHaveBeenCalled();
    expect(listening).toHaveBeenCalledOnce();
});

it('tells a subscription for as long as it lasts', async () => {
    const { subscribeRealtime } = await import('@/lib/realtime/subscribe');
    const onReconnect = vi.fn();
    const release = subscribeRealtime('notifications', () => {}, 'token', onReconnect);
    await vi.waitFor(() => expect(stomp.clients).toHaveLength(1));
    // Another channel keeps the connection after this subscription ends.
    (await load()).setSubmissionsCallback(() => {}, 'token');

    lastClient().connect();
    lastClient().connect();
    expect(onReconnect).toHaveBeenCalledOnce();

    release();
    lastClient().connect();
    expect(onReconnect).toHaveBeenCalledOnce();
});
