'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

import { describeTrackedClick, newScrollDepthSteps } from '@/lib/analytics/interactions';
import { trackLater } from '@/lib/analytics/later';

/**
 * Reports, for every page: clicks on elements marked with `data-track`, and how far down
 * the page was read (see `lib/analytics/interactions.ts`). Renders nothing.
 *
 * It only listens. The tracker decides whether anything is sent: without consent to
 * analytics, nothing is.
 */
export function InteractionTracker() {
    const pathname = usePathname();
    const reportedSteps = useRef(new Set<number>());

    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            const click = describeTrackedClick(event.target, window.location.host);
            if (!click) return;
            void trackLater('ui_click', { eventCategory: 'ui', ...click });
        };

        // In the capture phase: a handler further down that stops the event must not
        // hide the click from the count.
        document.addEventListener('click', onClick, { capture: true });
        return () => document.removeEventListener('click', onClick, { capture: true });
    }, []);

    useEffect(() => {
        // A new page starts from the top.
        const reported = reportedSteps.current;
        reported.clear();

        let scheduled = false;
        const measure = () => {
            scheduled = false;
            const steps = newScrollDepthSteps(
                {
                    scrollTop: window.scrollY,
                    viewportHeight: window.innerHeight,
                    documentHeight: document.documentElement.scrollHeight,
                },
                reported,
            );
            for (const step of steps) {
                reported.add(step);
                void trackLater('scroll_depth', {
                    eventCategory: 'engagement',
                    percentScrolled: step,
                });
            }
        };
        const onScroll = () => {
            if (scheduled) return;
            scheduled = true;
            window.requestAnimationFrame(measure);
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, [pathname]);

    return null;
}
