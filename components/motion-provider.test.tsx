// @vitest-environment jsdom

import { act, render, screen } from '@testing-library/react';
import { m } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MotionProvider } from '@/components/motion-provider';

const animationCode = vi.hoisted(() => ({ requests: 0 }));

// The connection drops during the first request and is back for the next one.
vi.mock('@/lib/motion-features', async () => {
    animationCode.requests += 1;
    if (animationCode.requests === 1) throw new Error('offline');
    return { default: (await import('framer-motion')).domMax };
});

const opacity = () => Number(screen.getByText('Your appeal').style.opacity);

/** Lets this many seconds go by, each with the imports that were started in it. */
async function pass(seconds: number) {
    for (let second = 0; second < seconds; second += 1) {
        await act(async () => {
            await vi.dynamicImportSettled();
            await vi.advanceTimersByTimeAsync(1_000);
        });
    }
}

describe('what fades in before the animation code is here', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    it('is shown once the code arrives, also when the first request for it fails', async () => {
        render(
            <MotionProvider>
                <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Your appeal
                </m.p>
            </MotionProvider>,
        );

        await pass(1);
        expect(animationCode.requests).toBe(1);
        expect(opacity()).toBeLessThan(0.01);

        await pass(3);
        expect(animationCode.requests).toBe(2);
        expect(opacity()).toBe(1);
    });
});
