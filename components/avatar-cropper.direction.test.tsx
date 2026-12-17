// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AvatarCropper } from './avatar-cropper';

/** Where the picture was last drawn: the left edge and the top edge. */
const drawImage = vi.fn();
const picture = () => {
    const [, x, y] = drawImage.mock.lastCall!;
    return { x, y };
};

/** The arrows of the pad by the place they take in its three columns. */
function pad() {
    const grid = screen.getByRole('button', { name: 'Move image left' }).parentElement!;
    const cells = [...grid.children];
    const fromTheLeft = getComputedStyle(grid).direction === 'ltr';
    return (row: number, column: number) =>
        cells[row * 3 + (fromTheLeft ? column : 2 - column)] as HTMLElement;
}

describe.each(['ltr', 'rtl'])('the arrows under the picture on a page that runs %s', (page) => {
    beforeEach(() => {
        document.documentElement.dir = page;
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            },
        );
        vi.stubGlobal(
            'Image',
            class {
                // Wide and high enough to be moved both ways once it is enlarged.
                width = 640;
                height = 640;
                onload: (() => void) | null = null;
                set src(_: string) {
                    queueMicrotask(() => this.onload?.());
                }
            },
        );
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            clearRect: vi.fn(),
            drawImage,
        } as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        drawImage.mockClear();
        document.documentElement.removeAttribute('dir');
    });

    it('stand on the sides they move it to', async () => {
        const user = userEvent.setup();
        render(
            <AvatarCropper initialImageUrl="/picture.png" onCancel={vi.fn()} onConfirm={vi.fn()} />,
        );
        await waitFor(() => expect(drawImage).toHaveBeenCalled());
        // Enlarged, so that there is something to move.
        screen.getByRole('slider').focus();
        await user.keyboard('{End}');

        const at = pad();
        const start = picture();
        await user.click(at(1, 0));
        expect(picture()).toEqual({ x: start.x - 8, y: start.y });

        await user.click(at(1, 2));
        expect(picture()).toEqual(start);

        await user.click(at(0, 1));
        expect(picture()).toEqual({ x: start.x, y: start.y - 8 });

        await user.click(at(2, 1));
        expect(picture()).toEqual(start);
    });
});
