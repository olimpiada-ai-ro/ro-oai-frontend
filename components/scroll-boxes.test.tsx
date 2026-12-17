// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { cleanup, render, screen } from '@testing-library/react';
import postcss from 'postcss';
import type { AnchorHTMLAttributes, ReactElement } from 'react';
import tailwindcss from 'tailwindcss';
import { afterEach, describe, expect, it, vi } from 'vitest';

import tailwindConfig from '@/tailwind.config';

vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }));

vi.mock('next/font/google', () => ({
    Onest: () => ({ className: '', variable: '' }),
    Unbounded: () => ({ className: '', variable: '' }),
}));

vi.mock('next-intl', () => ({
    useLocale: () => 'ro',
    useTranslations: () => (key: string) => key,
}));

vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: vi.fn() }),
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ children, href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
    useRouter: () => ({ refresh: vi.fn() }),
}));

import { ClassStudentsTable } from '@/components/classes/class-students-table';
import { LeaderboardView } from '@/components/leaderboard-view';
import type { ClassStudent } from '@/lib/classes';
import type { RoundRatingChange } from '@/lib/rating';
import type { GenericLeaderboardEntry } from '@/lib/types';

/** Renders with the site's style sheet, as its Tailwind builds it for what is on the page. */
async function renderStyled(element: ReactElement) {
    render(element);
    const { css } = await postcss([
        tailwindcss({
            ...tailwindConfig,
            content: [{ raw: document.body.innerHTML, extension: 'html' }],
        }),
    ]).process(readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8'), { from: undefined });
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
}

const positionOf = (element: Element) => getComputedStyle(element).position;

/**
 * The texts for screen readers in a table, and those of them that the box it scrolls in does
 * not hold: the nearest box around them with a position, which they go by, is outside it.
 */
function hiddenTextsIn(table: Element) {
    let box = table.parentElement!;
    while (getComputedStyle(box).overflowX !== 'auto') box = box.parentElement!;

    const all = [...box.querySelectorAll('.sr-only')];
    const loose = all.filter((text) => {
        expect(positionOf(text)).toBe('absolute');
        let holder = text.parentElement;
        while (holder && positionOf(holder) === 'static') holder = holder.parentElement;
        return !box.contains(holder);
    });
    return { all: all.map((text) => text.textContent), loose: loose.map((t) => t.textContent) };
}

const entries: GenericLeaderboardEntry[] = [1, 2].map((rank) => ({
    rank,
    userId: `user-${rank}`,
    username: `participant-${rank}`,
    totalScore: 100 - rank,
    rating: 1500,
    ratingTitle: 'SPECIALIST',
}));

describe('a box that scrolls', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
    });

    // Loose, each of them stood at the far end of its row, and the whole page was as wide and
    // as long as the table: a phone could be swiped onto an empty one.
    it('holds the titles that the leaderboard by points reads out', async () => {
        await renderStyled(<LeaderboardView leaderboard={entries} showRating />);

        expect(hiddenTextsIn(screen.getByRole('table'))).toEqual({
            all: ['titles.SPECIALIST', 'titles.SPECIALIST'],
            loose: [],
        });
    });

    it('holds the changes that the final leaderboard of a round reads out', async () => {
        const change: RoundRatingChange = {
            userId: 'user-1',
            rank: 1,
            performance: 1700,
            ratingBefore: 1480,
            ratingAfter: 1500,
            delta: 20,
            titleBefore: 'SPECIALIST',
            titleAfter: 'SPECIALIST',
        };
        await renderStyled(
            <LeaderboardView
                leaderboard={entries}
                simple
                ratingChanges={new Map([[change.userId, change]])}
            />,
        );

        expect(hiddenTextsIn(screen.getByRole('table'))).toEqual({
            all: ['deltaUp', 'titles.SPECIALIST'],
            loose: [],
        });
    });

    it('holds the hidden texts of the table a teacher has of a class', async () => {
        const student: ClassStudent = {
            userId: 'student-1',
            username: 'ana',
            firstName: 'Ana',
            lastName: 'Pop',
            joinedAt: '2026-09-20T08:00:00Z',
            lastActivityAt: null,
            submissionsLast7Days: 0,
            submissionsLast30Days: 0,
            problemsSolved: 0,
            problemsAttempted: 0,
            seasonScore: 0,
            path: {
                started: false,
                currentWeek: null,
                totalWeeks: 24,
                stepsDone: 0,
                stepsTotal: 96,
                currentModule: null,
                currentModuleEn: null,
            },
            assignments: [],
        };
        await renderStyled(
            <ClassStudentsTable classId={1} students={[student]} assignments={[]} />,
        );

        expect(hiddenTextsIn(screen.getByRole('table'))).toEqual({
            all: ['caption', 'actions'],
            loose: [],
        });
    });

    it.each([
        'overflow-auto',
        'overflow-x-auto',
        'overflow-y-auto',
        'overflow-scroll',
        'overflow-x-scroll',
        'overflow-y-scroll',
        // Tailwind writes the shared rule for variants too; jsdom's window is 1024 wide.
        'md:overflow-x-auto',
    ])('has a position with %s', async (name) => {
        await renderStyled(<div className={name}>box</div>);
        expect(positionOf(screen.getByText('box'))).toBe('relative');
    });

    it.each(['sticky', 'fixed', 'absolute'])('stays %s where it asks for that', async (name) => {
        await renderStyled(<div className={`overflow-y-auto md:overflow-x-auto ${name}`}>box</div>);
        expect(positionOf(screen.getByText('box'))).toBe(name);
    });
});

describe('the frame of a page', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
    });

    // Where no box inside it holds them, the frame cuts the hidden texts and the form fields
    // that Radix hides beside its switches: on an Arabic phone those stood outside the window.
    it.each(['platform-page-shell', 'home-page-shell'])(
        '%s holds all it contains',
        async (name) => {
            await renderStyled(<div className={name}>page</div>);
            expect(positionOf(screen.getByText('page'))).toBe('relative');
        },
    );
});
