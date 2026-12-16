'use client';

import type { ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';

/**
 * Shows everything inside at once: each animated element starts as its `animate` says and skips
 * its first animation. So nothing waits for the animation code, which arrives after the page is
 * interactive (Q-11), sometimes late and sometimes not at all.
 *
 * Nothing in here may therefore start hidden and count on a later `animate` to show it: if the
 * code arrives after that, the animation skipped is the one that would have shown it. And what
 * has to be seen moving, like the confetti after an appeal, needs an `AnimatePresence` of its own.
 */
export function WithoutEntranceAnimations({ children }: { children: ReactNode }) {
    return (
        <AnimatePresence initial={false}>
            <div>{children}</div>
        </AnimatePresence>
    );
}
