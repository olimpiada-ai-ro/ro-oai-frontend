import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import type { LiveCompetition } from '@/lib/live-competitions';

vi.mock('next-intl', () => ({ useLocale: () => 'ro' }));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');

    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

import { LiveCompetitionsBand } from '@/components/live/live-competitions-band';

const labels = {
    title: 'În desfășurare acum',
    subtitle: 'Sunt deschise chiar acum.',
    badge: 'În desfășurare',
    ends: 'Se termină',
    join: 'Înscrie-te la competiție',
    continue: 'Continuă',
    joined: 'Înscris',
    viewAll: 'Vezi toate competițiile',
};

const SERVER_NOW = '2026-12-09T00:00:00.000Z';

function live(overrides: Partial<LiveCompetition> = {}): LiveCompetition {
    return {
        id: 37,
        name: 'ONIA Winter-Warmup #1',
        description: 'Etichete încurcate, date lipsă și o prognoză buclucașă.',
        startTime: '2026-12-06T22:00:00Z',
        endTime: '2026-12-13T21:59:59Z',
        joined: false,
        ...overrides,
    };
}

const three = [
    live(),
    live({ id: 31, name: 'IOAI 2026 — Ziua 1 · Antrenament', endTime: '2026-12-31T21:59:00Z' }),
    live({ id: 32, name: 'IOAI 2026 — Ziua 2 · Antrenament', endTime: '2026-12-31T21:59:00Z' }),
];

describe('LiveCompetitionsBand', () => {
    afterEach(cleanup);

    it('renders nothing when no competition runs', () => {
        const { container } = render(
            <LiveCompetitionsBand competitions={[]} serverNow={SERVER_NOW} labels={labels} />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('names the section and says how many competitions run', () => {
        render(
            <LiveCompetitionsBand competitions={three} serverNow={SERVER_NOW} labels={labels} />,
        );

        const section = screen.getByRole('region', { name: /În desfășurare acum/ });
        expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
            'În desfășurare acum3',
        );
        expect(within(section).getByText('Sunt deschise chiar acum.')).toBeInTheDocument();
    });

    it('gives every running competition a card that leads to it, in the order it got', () => {
        render(
            <LiveCompetitionsBand competitions={three} serverNow={SERVER_NOW} labels={labels} />,
        );

        const cards = screen.getAllByRole('listitem').map((item) => within(item).getByRole('link'));

        expect(cards.map((card) => card.getAttribute('href'))).toEqual([
            '/competitions/37',
            '/competitions/31',
            '/competitions/32',
        ]);
        expect(cards[0]).toHaveTextContent('ONIA Winter-Warmup #1');
        expect(cards[0]).toHaveTextContent('Se termină peste 4 zile');
        expect(cards[1]).toHaveTextContent('Se termină peste 22 de zile');
    });

    it('features the first card only', () => {
        render(
            <LiveCompetitionsBand competitions={three} serverNow={SERVER_NOW} labels={labels} />,
        );

        const kinds = [...document.querySelectorAll('[data-live-card]')].map((card) =>
            card.getAttribute('data-live-card'),
        );
        expect(kinds).toEqual(['featured', 'regular', 'regular']);
    });

    it('tells a participant apart: a mark, and "continue" instead of "join"', () => {
        render(
            <LiveCompetitionsBand
                competitions={[live({ joined: true }), three[1]]}
                serverNow={SERVER_NOW}
                labels={labels}
            />,
        );

        const [mine, other] = screen
            .getAllByRole('listitem')
            .map((item) => within(item).getByRole('link'));

        expect(mine).toHaveTextContent('Înscris');
        expect(mine).toHaveTextContent('Continuă');
        expect(mine).not.toHaveTextContent('Înscrie-te la competiție');
        expect(other).toHaveTextContent('Înscrie-te la competiție');
        expect(other).not.toHaveTextContent('Continuă');
    });

    it('shows how much of the window has passed', () => {
        render(
            <LiveCompetitionsBand
                competitions={[
                    live({ startTime: '2026-12-08T00:00:00Z', endTime: '2026-12-12T00:00:00Z' }),
                ]}
                serverNow={SERVER_NOW}
                labels={labels}
            />,
        );

        const bar = document.querySelector('[data-live-card] [style*="width"]') as HTMLElement;
        expect(bar.style.width).toBe('25%');
        // A decoration: the time left is said in words beside it.
        expect(bar.parentElement).toHaveAttribute('aria-hidden', 'true');
    });

    it('never splits a name at its hyphen, nor leaves its number alone on a line', () => {
        render(
            <LiveCompetitionsBand competitions={[live()]} serverNow={SERVER_NOW} labels={labels} />,
        );

        const name = screen.getByRole('heading', { level: 3 });
        expect(name).toHaveTextContent('ONIA Winter-Warmup #1');
        expect(name.querySelector('.whitespace-nowrap')).toHaveTextContent('Winter-Warmup #1');
    });

    it('caps the cards and keeps the rest one click away', () => {
        const five = [
            ...three,
            live({ id: 50, name: 'A patra' }),
            live({ id: 51, name: 'A cincea' }),
        ];
        render(
            <LiveCompetitionsBand
                competitions={five}
                serverNow={SERVER_NOW}
                labels={labels}
                limit={3}
                viewAllHref="/competitions"
            />,
        );

        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        // The count still says how many run in all.
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('5');
        expect(screen.getByRole('link', { name: 'Vezi toate competițiile' })).toHaveAttribute(
            'href',
            '/competitions',
        );
    });

    it('has no "view all" on the competitions page itself', () => {
        render(
            <LiveCompetitionsBand competitions={three} serverNow={SERVER_NOW} labels={labels} />,
        );

        expect(screen.queryByRole('link', { name: 'Vezi toate competițiile' })).toBeNull();
    });

    it('leaves out a summary the competition does not have', () => {
        render(
            <LiveCompetitionsBand
                competitions={[live({ description: '' })]}
                serverNow={SERVER_NOW}
                labels={labels}
            />,
        );

        expect(screen.getByRole('listitem').querySelector('p')).toBeNull();
    });
});
