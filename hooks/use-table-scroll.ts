import { useCallback, type RefCallback } from 'react';

/** With no more than this left to scroll, in pixels, nothing is out of view on that side. */
const TOLERANCE = 10;

/**
 * Marks a `.table-scroll-container` with what is out of view of its table, for the fades that
 * app/globals.css draws over its two ends: `scrolled-start` once the beginning has gone,
 * `scrolled-end` when the end is in view.
 *
 * The ref goes on the container, and works from the moment the container is drawn: a table may
 * come long after its page, in a tab. The container and its fades stand still. What scrolls is
 * the box that the `Table` component has around its table.
 */
export function useTableScroll(): RefCallback<HTMLElement> {
    return useCallback((container) => {
        if (!container) return;
        const table = container.querySelector('table');
        const scroller = table?.parentElement ?? container;

        const update = () => {
            // On a right-to-left page the beginning is on the right, and `scrollLeft` goes down
            // from 0.
            const scrolled = Math.abs(scroller.scrollLeft);
            const furthest = scroller.scrollWidth - scroller.clientWidth;
            container.classList.toggle('scrolled-start', scrolled > TOLERANCE);
            container.classList.toggle('scrolled-end', scrolled >= furthest - TOLERANCE);
        };

        update();
        scroller.addEventListener('scroll', update, { passive: true });
        // The window may change the room there is, and other rows the width of the table.
        const observer = new ResizeObserver(update);
        observer.observe(scroller);
        if (table) observer.observe(table);

        return () => {
            scroller.removeEventListener('scroll', update);
            observer.disconnect();
        };
    }, []);
}
