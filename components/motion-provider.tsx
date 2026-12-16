'use client';

import type { ReactNode } from 'react';
import { LazyMotion } from 'framer-motion';

/** How long to wait, each time, before asking again for code that did not arrive, in ms. */
const RETRY_AFTER = [1_500, 3_000, 6_000, 12_000, 24_000];

/**
 * What fades in stays invisible until this code is here, and `LazyMotion` asks for it only
 * once. A connection that drops at that moment would hide it until the next reload.
 */
async function loadFeatures() {
    for (const pause of RETRY_AFTER) {
        try {
            return (await import('@/lib/motion-features')).default;
        } catch {
            await new Promise((resolve) => setTimeout(resolve, pause));
        }
    }
    return (await import('@/lib/motion-features')).default;
}

/**
 * Animations through `m` components, whose features load after the page is interactive, so
 * that the animation library stays out of every page's first load (Q-11). Components use `m`,
 * never `motion`, which would bring all of it back.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
    return <LazyMotion features={loadFeatures}>{children}</LazyMotion>;
}
