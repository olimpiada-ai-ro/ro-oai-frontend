// @vitest-environment jsdom
// With the real animation library, which happy-dom's half of the animation API breaks.

/**
 * The confetti after an appeal is sent. It flew for months without anybody seeing it: the page
 * around it skips the first animation of everything inside, so each piece began at the end of
 * its flight, where it is transparent.
 */
import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domMax, LazyMotion } from 'framer-motion';
import { NextIntlClientProvider } from 'next-intl';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppealResponse } from '@/lib/api';
import type { CompetitionUserResponse } from '@/lib/types';
import messages from '@/locales/en.json';

const appeal: AppealResponse = {
    id: 1,
    competitionId: 38,
    userId: 'ana',
    problemId: 1,
    problemTitle: 'Iris',
    explanation: 'The answer key is wrong.',
    status: 'PENDING',
    adminResponse: null,
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: null,
};

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/api', () => ({
    getMyAppeals: async () => [],
    createAppeals: async () => [appeal],
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
}));

import { AppealSection } from '@/components/appeal-section';
import { WithoutEntranceAnimations } from '@/components/without-entrance-animations';

const t = messages.appeals;

const competition = {
    id: 38,
    joined: true,
    hasAppeal: false,
    appealDeadline: '2026-12-15T12:00:00Z',
    problems: [{ id: 1, title: 'Iris', lastAttemptedScore: 40 }],
} as CompetitionUserResponse;

const pieces = () => [
    ...document.querySelectorAll<HTMLElement>('.pointer-events-none[aria-hidden="true"] span'),
];
/** The pieces that can be seen now: neither transparent nor shrunk to a point. */
const piecesInSight = () =>
    pieces().filter(({ style }) => {
        const scale = Number(/scale\(([^)]+)\)/.exec(style.transform)?.[1] ?? 1);
        return Number(style.opacity) > 0.01 && scale > 0.01;
    });

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Sends an appeal as one does, up to the moment the window closes on the list of appeals. */
async function sendAppeal(animationCode: Promise<typeof domMax>) {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Europe/Bucharest">
            <LazyMotion features={() => animationCode}>
                <WithoutEntranceAnimations>
                    <AppealSection competition={competition} />
                </WithoutEntranceAnimations>
            </LazyMotion>
        </NextIntlClientProvider>,
    );
    await user.click(await screen.findByRole('button', { name: t.submitAppeal }));
    await user.click(screen.getByRole('button', { name: /Iris/ }));
    await user.type(screen.getByRole('textbox'), appeal.explanation);
    await user.click(screen.getByRole('button', { name: 'Submit appeal' }));
    await pass(1_250);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: t.yourAppeals })).toBeInTheDocument();
}

describe('the confetti after an appeal is sent', () => {
    let reducedMotion: boolean;

    // One faked clock for the whole file: the frames the library draws in stop when it changes.
    beforeAll(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
    afterAll(() => void vi.useRealTimers());

    beforeEach(() => {
        vi.setSystemTime(appeal.createdAt);
        reducedMotion = false;
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: reducedMotion && query === '(prefers-reduced-motion: reduce)',
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('can be seen for a moment, and is gone two seconds later', async () => {
        await sendAppeal(Promise.resolve(domMax));
        await pass(400);
        expect(piecesInSight().length).toBeGreaterThan(10);

        await pass(2_000);
        expect(pieces()).toHaveLength(0);
    });

    it('stays away when motion is reduced', async () => {
        reducedMotion = true;
        await sendAppeal(Promise.resolve(domMax));

        expect(pieces()).toHaveLength(0);
    });

    it('leaves nothing on the screen when the animation code never arrives', async () => {
        await sendAppeal(new Promise(() => {}));
        await pass(400);
        expect(piecesInSight()).toHaveLength(0);

        await pass(2_000);
        expect(pieces()).toHaveLength(0);
    });

    it('leaves nothing on the screen when the animation code arrives in the middle', async () => {
        let arrive = (_: typeof domMax) => {};
        await sendAppeal(new Promise((resolve) => (arrive = resolve)));
        await pass(1_000);
        expect(piecesInSight()).toHaveLength(0);
        arrive(domMax);
        await pass(300);

        await pass(2_000);
        expect(pieces()).toHaveLength(0);
    });
});
