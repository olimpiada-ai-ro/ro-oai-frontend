'use client';

import type { ReactNode } from 'react';
import { LazyMotion } from 'framer-motion';

const loadFeatures = () => import('@/lib/motion-features').then((module) => module.default);

/**
 * Animations through `m` components, whose features load after the page is interactive, so
 * that the animation library stays out of every page's first load (Q-11). Components use `m`,
 * never `motion`, which would bring all of it back.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
    return <LazyMotion features={loadFeatures}>{children}</LazyMotion>;
}
