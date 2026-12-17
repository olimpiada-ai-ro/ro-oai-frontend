// @vitest-environment node
/**
 * The live connection when a server stops answering, with the real STOMP client. Asked to close, a
 * dead connection does not confirm its end: Chrome waits a minute for that, and so does this
 * socket, for ever.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

class DeadEndSocket {
    static readonly made: DeadEndSocket[] = [];
    readyState = 0;
    binaryType = 'blob';
    onopen: ((event: object) => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: ((event: object) => void) | null = null;
    onerror: ((event: object) => void) | null = null;
    closeAsked = false;

    constructor(readonly url: string) {
        DeadEndSocket.made.push(this);
    }

    send() {}

    close() {
        this.closeAsked = true;
        this.readyState = 2;
    }

    open() {
        this.readyState = 1;
        this.onopen?.({});
    }

    receive(data: string) {
        this.onmessage?.({ data });
    }

    /** The answer to CONNECT, with the backend's heartbeats: one every 8 s, one wanted every 30 s. */
    accept() {
        this.receive('CONNECTED\nversion:1.2\nheart-beat:8000,30000\n\n\0');
    }
}

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({
        toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    vi.stubGlobal('WebSocket', DeadEndSocket);
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test');
    DeadEndSocket.made.length = 0;
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

/** Opens the page's connection; with `answer`, the server answers it at once. */
async function connect({ answer }: { answer: boolean }) {
    const live = await import('@/lib/realtime/stomp-client');
    const reconnected = vi.fn();
    live.onReconnect(reconnected);
    live.setNotificationsCallback(() => {}, 'token');
    await vi.advanceTimersByTimeAsync(0);
    const socket = DeadEndSocket.made[0];
    socket.open();
    if (answer) socket.accept();
    return { socket, reconnected };
}

/** Lets the server's heartbeats come for `ms`, each `every` ms. */
async function heartbeats(socket: DeadEndSocket, ms: number, every: number) {
    for (let passed = 0; passed < ms; passed += every) {
        await vi.advanceTimersByTimeAsync(every);
        socket.receive('\n');
    }
}

it('keeps a connection whose server sends heartbeats, also ones that come late', async () => {
    const { socket } = await connect({ answer: true });

    await heartbeats(socket, 5 * 60_000, 8_000);
    // Spring may send one as late as twice its interval.
    await heartbeats(socket, 5 * 60_000, 16_000);

    expect(DeadEndSocket.made).toHaveLength(1);
    expect(socket.closeAsked).toBe(false);
});

it('drops a silent connection without waiting for its end, and the page is told when it is back', async () => {
    const { socket, reconnected } = await connect({ answer: true });
    await heartbeats(socket, 60_000, 8_000);

    await vi.advanceTimersByTimeAsync(19_000);
    expect(socket.closeAsked).toBe(false);
    // Silent for 20 s, given up at the next check at the latest, and tried again 3 s later.
    await vi.advanceTimersByTimeAsync(11_000 + 3_000);
    expect(socket.closeAsked).toBe(true);
    expect(DeadEndSocket.made).toHaveLength(2);

    const next = DeadEndSocket.made[1];
    next.open();
    next.accept();
    expect(reconnected).toHaveBeenCalledOnce();
});

it('makes an attempt again that is not answered within 10 s', async () => {
    const { socket } = await connect({ answer: false });

    await vi.advanceTimersByTimeAsync(9_900);
    expect(socket.closeAsked).toBe(false);
    await vi.advanceTimersByTimeAsync(100 + 3_000);
    expect(socket.closeAsked).toBe(true);
    expect(DeadEndSocket.made).toHaveLength(2);
});

it('keeps an attempt that is answered within 10 s', async () => {
    const { socket } = await connect({ answer: false });

    await vi.advanceTimersByTimeAsync(9_500);
    socket.accept();
    await heartbeats(socket, 60_000, 8_000);

    expect(DeadEndSocket.made).toHaveLength(1);
    expect(socket.closeAsked).toBe(false);
});
