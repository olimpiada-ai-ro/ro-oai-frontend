import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ status: 'authenticated', markEditorialRead: vi.fn() }));

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: mocks.status }) }));
vi.mock('@/lib/editorial-reads', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/editorial-reads')>()),
    markEditorialRead: mocks.markEditorialRead,
}));

import { EditorialReadTracker } from '@/components/editorial/editorial-read-tracker';

type Callback = (entries: Array<{ isIntersecting: boolean }>) => void;
let observed: Callback | null = null;

class FakeObserver {
    constructor(callback: Callback) {
        observed = callback;
    }
    observe() {}
    disconnect() {}
}

describe('EditorialReadTracker', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('IntersectionObserver', FakeObserver);
        window.sessionStorage.clear();
        mocks.status = 'authenticated';
        mocks.markEditorialRead.mockReset();
        observed = null;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('counts a read after the editorial was on screen long enough, in stretches', () => {
        render(
            <EditorialReadTracker
                target={{ kind: 'competition', competitionId: 7 }}
                dwellMs={10_000}
            >
                <p>Editorial</p>
            </EditorialReadTracker>,
        );
        act(() => observed?.([{ isIntersecting: true }]));
        act(() => vi.advanceTimersByTime(6_000));
        act(() => observed?.([{ isIntersecting: false }]));
        act(() => vi.advanceTimersByTime(60_000));
        expect(mocks.markEditorialRead).not.toHaveBeenCalled();

        act(() => observed?.([{ isIntersecting: true }]));
        act(() => vi.advanceTimersByTime(4_000));
        expect(mocks.markEditorialRead).toHaveBeenCalledWith({
            kind: 'competition',
            competitionId: 7,
        });
        expect(window.sessionStorage.getItem('editorial-read:competition:7')).toBe('1');
    });

    it('counts each editorial once per session, and never for a signed-out visitor', () => {
        window.sessionStorage.setItem('editorial-read:article:ghid', '1');
        render(
            <EditorialReadTracker target={{ kind: 'article', slug: 'ghid' }} dwellMs={1_000}>
                <p>Editorial</p>
            </EditorialReadTracker>,
        );
        expect(observed).toBeNull();

        mocks.status = 'unauthenticated';
        render(
            <EditorialReadTracker target={{ kind: 'article', slug: 'alt-ghid' }} dwellMs={1_000}>
                <p>Editorial</p>
            </EditorialReadTracker>,
        );
        expect(observed).toBeNull();
        act(() => vi.advanceTimersByTime(5_000));
        expect(mocks.markEditorialRead).not.toHaveBeenCalled();
    });
});
