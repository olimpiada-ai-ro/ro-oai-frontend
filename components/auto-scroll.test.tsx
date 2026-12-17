import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AutoScrollGroup, AutoScrollStrip, AutoScrollToggle } from '@/components/auto-scroll';

/** The cards are 1000 pixels wide together, in a view of 800. */
const LENGTH = 1000;

const animations: { currentTime: number; cancel: ReturnType<typeof vi.fn> }[] = [];
const animate = vi.fn();
let still = false;

beforeEach(() => {
    animations.length = 0;
    animate.mockReset();
    animate.mockImplementation(() => {
        const animation = { currentTime: 0, cancel: vi.fn() };
        animations.push(animation);
        return animation;
    });
    still = false;
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            get matches() {
                return still;
            },
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    );
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(private notify: () => void) {}
            observe() {
                this.notify();
            }
            disconnect() {}
        },
    );
    HTMLElement.prototype.animate = animate as never;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: LENGTH,
    } as DOMRect);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const strip = (reverse = false) => (
    <AutoScrollGroup>
        <AutoScrollToggle pauseLabel="Oprește" playLabel="Pornește" />
        <AutoScrollStrip label="Primii" reverse={reverse}>
            <li>
                <a href="/ana">ana</a>
            </li>
            <li>
                <a href="/bob">bob</a>
            </li>
        </AutoScrollStrip>
    </AutoScrollGroup>
);

const view = () => screen.getByRole('group', { name: 'Primii' });
const moving = () => animations.filter(({ cancel }) => cancel.mock.calls.length === 0).length;

describe('AutoScrollStrip', () => {
    it('comes from the server as one ordinary list', () => {
        const html = renderToString(strip());
        expect(html.match(/<ol/g)).toHaveLength(1);
        expect(html.match(/href="\/ana"/g)).toHaveLength(1);
        expect(html).not.toContain('aria-hidden');
        expect(html).not.toContain('Oprește');
    });

    it('moves by itself, over copies that only the eye meets', () => {
        render(strip());

        expect(animate).toHaveBeenCalledExactlyOnceWith(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(-1000px)' }],
            expect.objectContaining({ iterations: Infinity, direction: 'normal' }),
        );
        expect(within(view()).getAllByRole('list')).toHaveLength(1);
        expect(within(view()).getAllByRole('link')).toHaveLength(2);
        const links = [...view().querySelectorAll('a')];
        expect(links.map((link) => [link.textContent, link.tabIndex])).toEqual([
            ['ana', 0],
            ['bob', 0],
            ['ana', -1],
            ['bob', -1],
        ]);
    });

    it('stays still for who asked for less motion', () => {
        still = true;
        render(strip());

        expect(animate).not.toHaveBeenCalled();
        expect(view().querySelectorAll('ol')).toHaveLength(1);
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('can be stopped and started, and goes on from where it was', async () => {
        const user = userEvent.setup();
        render(strip());
        const duration = animate.mock.calls[0][1].duration;
        animations[0].currentTime = duration / 4;

        await user.click(screen.getByRole('button', { name: 'Oprește' }));
        expect(moving()).toBe(0);
        // A quarter of the way: the row is scrolled to what was in view.
        expect(view().scrollLeft).toBe(250);

        await user.click(screen.getByRole('button', { name: 'Pornește' }));
        expect(moving()).toBe(1);
        expect(view().scrollLeft).toBe(0);
        expect(animations.at(-1)?.currentTime).toBe(duration / 4);
    });

    it('waits under a mouse and under the focus', () => {
        render(strip());

        fireEvent.pointerEnter(view(), { pointerType: 'mouse' });
        expect(moving()).toBe(0);
        act(() => within(view()).getAllByRole('link')[0].focus());
        fireEvent.pointerLeave(view(), { pointerType: 'mouse' });
        // The mouse is gone, the focus is not.
        expect(moving()).toBe(0);
        act(() => within(view()).getAllByRole('link')[0].blur());
        expect(moving()).toBe(1);
    });

    it('waits for a finger, and a moment longer', () => {
        vi.useFakeTimers();
        render(strip());

        fireEvent.touchStart(view());
        expect(moving()).toBe(0);
        fireEvent.touchEnd(view());
        vi.advanceTimersByTime(2000);
        // Still sliding after the finger is gone.
        fireEvent.scroll(view());
        vi.advanceTimersByTime(2000);
        expect(moving()).toBe(0);
        vi.advanceTimersByTime(1000);
        expect(moving()).toBe(1);
    });

    it('can go the other way', () => {
        render(strip(true));
        const { duration, direction } = animate.mock.calls[0][1];

        expect(direction).toBe('reverse');
        // It starts with the first card in view all the same.
        expect(animations[0].currentTime).toBe(duration);
    });
});
