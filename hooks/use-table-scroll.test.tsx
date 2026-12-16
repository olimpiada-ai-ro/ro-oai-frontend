// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';

import { useTableScroll } from './use-table-scroll';

/** A page whose table waits in a tab, as the submissions of a problem do. */
function Page({ open }: { open: boolean }) {
    const ref = useTableScroll();
    return open ? (
        <div ref={ref} className="table-scroll-container" data-testid="container">
            <Table>
                <TableBody>
                    <TableRow>
                        <TableCell>101</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>
    ) : null;
}

/** jsdom lays nothing out: this much of the table is in view, at this much scrolled. */
const layout = { table: 760, view: 356, scrolled: 0 };
/** The elements whose size is watched, and what is called when it changes. */
const watched = new Map<Element, () => void>();

const container = () => screen.getByTestId('container');
/** The box the `Table` component draws around its table. */
const scroller = () => screen.getByRole('table').parentElement!;

function scrollTo(scrolled: number) {
    layout.scrolled = scrolled;
    fireEvent.scroll(scroller());
}

/** Which of the two fades app/globals.css draws, on a phone. */
function fades() {
    const { classList } = container();
    return {
        atTheStart: classList.contains('scrolled-start'),
        atTheEnd: !classList.contains('scrolled-end'),
    };
}

describe('the marks of what is out of view in a wide table', () => {
    beforeAll(() => {
        // Only the box around the table is scrolled; the container is as wide as it.
        const isScroller = (element: Element) => element.firstElementChild?.tagName === 'TABLE';
        vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (
            this: Element,
        ) {
            return isScroller(this) ? Math.max(layout.table, layout.view) : layout.view;
        });
        vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => layout.view);
        vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockImplementation(function (
            this: Element,
        ) {
            return isScroller(this) ? layout.scrolled : 0;
        });
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(private readonly callback: () => void) {}
                observe(element: Element) {
                    watched.set(element, this.callback);
                }
                disconnect() {
                    for (const [element, callback] of watched)
                        if (callback === this.callback) watched.delete(element);
                }
            },
        );
    });

    beforeEach(() => {
        Object.assign(layout, { table: 760, view: 356, scrolled: 0 });
    });
    afterEach(cleanup);

    it('come with a table that is drawn after its page', () => {
        const { rerender } = render(<Page open={false} />);
        rerender(<Page open />);
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: true });

        scrollTo(404);
        expect(fades()).toEqual({ atTheStart: true, atTheEnd: false });
    });

    it.each([
        ['from left to right', 1],
        // There the browser counts from 0 down.
        ['from right to left', -1],
    ])('follow the table as it is scrolled %s', (_, sign) => {
        render(<Page open />);
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: true });

        scrollTo(200 * sign);
        expect(fades()).toEqual({ atTheStart: true, atTheEnd: true });

        scrollTo(404 * sign);
        expect(fades()).toEqual({ atTheStart: true, atTheEnd: false });

        scrollTo(0);
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: true });
    });

    it('are not there when the whole table is in view, and come when it no longer is', () => {
        layout.table = 356;
        render(<Page open />);
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: false });

        // The next page of the list has wider rows.
        layout.table = 760;
        act(() => watched.get(screen.getByRole('table'))!());
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: true });

        // The phone is turned.
        layout.view = 800;
        act(() => watched.get(scroller())!());
        expect(fades()).toEqual({ atTheStart: false, atTheEnd: false });
    });

    it('stop with the table', () => {
        const { rerender } = render(<Page open />);
        const [box, marked] = [scroller(), container()];
        expect(watched.size).toBe(2);

        rerender(<Page open={false} />);
        expect(watched.size).toBe(0);
        const before = marked.className;
        layout.scrolled = 404;
        fireEvent.scroll(box);
        expect(marked.className).toBe(before);
    });

    it('are the ones the styles know', () => {
        const styles = readFileSync('app/globals.css', 'utf8');
        expect(styles).toContain('.table-scroll-container.scrolled-start::before');
        expect(styles).toContain('.table-scroll-container.scrolled-end::after');
    });
});
