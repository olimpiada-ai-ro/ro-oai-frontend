import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { RatingDistribution } from '@/components/rating/rating-distribution';
import roMessages from '@/locales/ro.json';
import { RATING_LADDER, type RatingBoard } from '@/lib/rating';

/** 200 participants: 40 on 900, 100 on 1200, 30 on 1600, 29 on 1700 and one on 2200. */
const board: RatingBoard = {
    ratedStudents: 200,
    entries: [],
    distribution: [
        { from: 900, count: 40 },
        { from: 1200, count: 100 },
        { from: 1600, count: 30 },
        { from: 1700, count: 29 },
        { from: 2200, count: 1 },
    ],
    titles: RATING_LADDER.map(({ title, min }) => ({
        title,
        from: min ?? 0,
        count: { NOVICE: 40, APPRENTICE: 100, SPECIALIST: 59, MASTER: 1 }[title as string] ?? 0,
    })),
    nextRound: null,
};

function renderSpread(own?: number) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <RatingDistribution board={board} own={own} />
        </NextIntlClientProvider>,
    );
}

const title = (name: RegExp) => screen.getByRole('button', { name });
const column = (container: HTMLElement, from: number) =>
    container.querySelector(`[data-step="${from}"]`) as HTMLElement;
const details = () => screen.queryByTestId('rating-title-details');
const mouse = { pointerType: 'mouse' };

describe('RatingDistribution', () => {
    it('has a place for every title, from the lowest, also for one nobody holds', () => {
        renderSpread();

        const names = screen
            .getAllByRole('button')
            .map((button) => button.getAttribute('aria-label'))
            .filter(Boolean);
        expect(names.map((name) => name?.replace(/\s/g, ' '))).toEqual([
            'Începător, sub 1200: 40 de participanți, 20 % din total',
            'Ucenic, 1200–1399: 100 de participanți, 50 % din total',
            'Practician, 1400–1599: Încă nimeni',
            'Specialist, 1600–1799: 59 de participanți, 30 % din total',
            'Expert, 1800–1999: Încă nimeni',
            'Candidat Maestru, 2000–2199: Încă nimeni',
            'Maestru, 2200–2399: 1 participant, 0,5 % din total',
            'Mare Maestru, de la 2400: Încă nimeni',
        ]);
    });

    it('shows a title and the column under the mouse, and nothing once it leaves', () => {
        const { container } = renderSpread();
        expect(details()).not.toBeInTheDocument();

        fireEvent.pointerEnter(column(container, 1700), mouse);
        expect(details()).toHaveTextContent('Specialist');
        expect(details()).toHaveTextContent('1600–1799');
        expect(details()).toHaveTextContent('59 de participanți');
        expect(details()).toHaveTextContent('1700–1799: 29 de participanți');

        fireEvent.pointerEnter(column(container, 1200), mouse);
        expect(details()).toHaveTextContent('Ucenic');
        expect(details()).toHaveTextContent('1200–1299: 100 de participanți');

        fireEvent.pointerLeave(screen.getByRole('group'), mouse);
        expect(details()).not.toBeInTheDocument();
    });

    it('says that a title is still free, and counts no column of it', () => {
        const { container } = renderSpread();

        fireEvent.pointerEnter(column(container, 2400), mouse);
        expect(details()).toHaveTextContent('Mare Maestru');
        expect(details()).toHaveTextContent('Încă nimeni');
        expect(details()).not.toHaveTextContent('participan');
    });

    it('keeps what a finger tapped, until a tap elsewhere', async () => {
        const user = userEvent.setup();
        const { container } = renderSpread();

        // A finger leaves the screen before the tap counts as a click.
        fireEvent.pointerEnter(column(container, 1600), { pointerType: 'touch' });
        expect(details()).not.toBeInTheDocument();
        await user.pointer({ keys: '[TouchA]', target: column(container, 1600) });
        fireEvent.pointerLeave(screen.getByRole('group'), { pointerType: 'touch' });
        expect(details()).toHaveTextContent('1600–1699: 30 de participanți');

        fireEvent.pointerDown(document.body);
        expect(details()).not.toBeInTheDocument();
    });

    it('is one stop for the keyboard, whose arrows walk the titles', async () => {
        const user = userEvent.setup();
        renderSpread();

        act(() => title(/^Începător/).focus());
        expect(details()).toHaveTextContent('40 de participanți');
        await user.keyboard('{ArrowRight}');
        expect(title(/^Ucenic/)).toHaveFocus();
        expect(details()).toHaveTextContent('100 de participanți');
        await user.keyboard('{End}');
        expect(title(/^Mare Maestru/)).toHaveFocus();
        await user.keyboard('{ArrowRight}');
        expect(title(/^Mare Maestru/)).toHaveFocus();
        expect(title(/^Mare Maestru/)).toHaveAttribute('tabindex', '0');
        expect(title(/^Începător/)).toHaveAttribute('tabindex', '-1');
        await user.keyboard('{Escape}');
        expect(details()).not.toBeInTheDocument();
    });

    it('marks the reader and starts the keyboard at their title', () => {
        renderSpread(1643);

        expect(screen.getByText('Tu · 1643')).toBeInTheDocument();
        expect(title(/^Specialist/)).toHaveAttribute('tabindex', '0');
    });

    it('opens on request on a phone', async () => {
        const user = userEvent.setup();
        renderSpread();

        const toggle = title(/^Cum sunt împărțite/);
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await user.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
    });
});
