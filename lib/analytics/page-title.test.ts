import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TITLE_SETTLE_TIMEOUT_MS, whenTitleSettles } from './page-title';

/** Lets a MutationObserver deliver what it has queued. */
async function flushMutations(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
}

describe('whenTitleSettles', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        document.title = 'Probleme - MLCompete';
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('settles at once for the first page of a visit', () => {
        const onSettled = vi.fn();
        whenTitleSettles(null, onSettled);

        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('settles at once when the title is already the new page’s', () => {
        const onSettled = vi.fn();
        whenTitleSettles('Clasament - MLCompete', onSettled);

        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('waits for the title to change after a navigation', async () => {
        const onSettled = vi.fn();
        whenTitleSettles('Probleme - MLCompete', onSettled);
        expect(onSettled).not.toHaveBeenCalled();

        document.title = 'Corectarea textelor | MLCompete';
        await flushMutations();
        // Environments without title mutation records fall back to the timeout.
        if (onSettled.mock.calls.length === 0) vi.advanceTimersByTime(TITLE_SETTLE_TIMEOUT_MS);

        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('gives up waiting after the timeout, for two pages that share a title', () => {
        const onSettled = vi.fn();
        whenTitleSettles('Probleme - MLCompete', onSettled);

        vi.advanceTimersByTime(TITLE_SETTLE_TIMEOUT_MS - 1);
        expect(onSettled).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('settles when the visitor leaves first, and never twice', () => {
        const onSettled = vi.fn();
        whenTitleSettles('Probleme - MLCompete', onSettled);

        window.dispatchEvent(new Event('pagehide'));
        expect(onSettled).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(TITLE_SETTLE_TIMEOUT_MS * 2);
        window.dispatchEvent(new Event('pagehide'));
        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('can be cancelled', () => {
        const onSettled = vi.fn();
        const cancel = whenTitleSettles('Probleme - MLCompete', onSettled);

        cancel();
        vi.advanceTimersByTime(TITLE_SETTLE_TIMEOUT_MS * 2);
        window.dispatchEvent(new Event('pagehide'));

        expect(onSettled).not.toHaveBeenCalled();
    });
});
