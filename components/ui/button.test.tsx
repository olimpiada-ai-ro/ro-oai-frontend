import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from './button';

const ripples = () => document.querySelectorAll('.animate-ripple').length;

const wait = (milliseconds: number) =>
    act(() => {
        vi.advanceTimersByTime(milliseconds);
    });

/** Like "Load more" on the last page of a list, or a button that closes its own dialog. */
function GoneWithItsClick() {
    const [shown, setShown] = useState(true);
    return shown ? <Button onClick={() => setShown(false)}>Load more</Button> : null;
}

/**
 * When a test file ends, Vitest takes the page away, and a timer that is still running goes off
 * without one. React reads `window` at every state update, so that ends the run with an error
 * although every test passed.
 */
function withoutPage(run: () => void) {
    const page = Object.getOwnPropertyDescriptor(globalThis, 'window')!;
    Reflect.deleteProperty(globalThis, 'window');
    try {
        run();
    } finally {
        Object.defineProperty(globalThis, 'window', page);
    }
}

describe('the ripple of a clicked button', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('ends 600 ms after its own click, also when another click follows', () => {
        render(<Button>Save</Button>);
        const button = screen.getByRole('button', { name: 'Save' });

        fireEvent.click(button);
        wait(400);
        fireEvent.click(button);
        wait(199);
        expect(ripples()).toBe(2);

        wait(1);
        expect(ripples()).toBe(1);

        wait(399);
        expect(ripples()).toBe(1);

        wait(1);
        expect(ripples()).toBe(0);
    });

    it('leaves no timer behind when its click takes the button away', () => {
        render(<GoneWithItsClick />);

        fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

        expect(screen.queryByRole('button')).toBeNull();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('does nothing once the button and its page are gone', () => {
        const { unmount } = render(<Button>Save</Button>);
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(ripples()).toBe(1);

        unmount();

        expect(() => withoutPage(() => vi.advanceTimersByTime(600))).not.toThrow();
    });
});
