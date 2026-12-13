import { act, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import WinterWarmupPage from '@/app/(landing)/[locale]/winter-warmup/page';
import { calendarLink } from './calendar';
import { LiveRound, RoundAction, RoundLink, RoundStatus } from './live-round';
import { currentRound, rounds } from './schedule';

describe('Winter-Warmup', () => {
    afterEach(() => vi.useRealTimers());

    it.each([
        ['2026-12-06T21:59:59Z', 'upcoming', 37],
        ['2026-12-06T22:00:00Z', 'active', 37],
        ['2026-12-13T21:59:59Z', 'active', 37],
        ['2026-12-13T22:00:00Z', 'active', 38],
        ['2026-12-20T22:00:00Z', 'active', 39],
        ['2026-12-27T22:00:00Z', 'active', 40],
        ['2027-01-03T21:59:59Z', 'active', 40],
        ['2027-01-03T22:00:00Z', 'finished', 40],
    ])('selects the right scene at %s', (iso, phase, id) => {
        const status = currentRound(Date.parse(iso));
        expect(status.phase).toBe(phase);
        expect(rounds[status.index].id).toBe(id);
    });

    it.each(['ro', 'en'] as const)('renders the full %s page before hydration', async (locale) => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-16T00:00:00Z'));
        const page = await WinterWarmupPage({ params: Promise.resolve({ locale }) });
        const body = document.createElement('div');
        body.innerHTML = renderToStaticMarkup(page);
        expect(body.querySelector('.nav-cta')).toHaveAttribute(
            'href',
            `/${locale}/competitions/38`,
        );
        expect(body.querySelector('.active-round')).toHaveTextContent(rounds[1][locale]);
        expect(body.querySelectorAll('details')).toHaveLength(5);
        expect(body.querySelectorAll('a[download]')).toHaveLength(3);
        expect(body.querySelector('#runda-1 .calendar-link')).toHaveAttribute(
            'href',
            `/${locale}/competitions/37?tab=final`,
        );
        for (const [index, round] of rounds.entries()) {
            const panel = body.querySelector('#runda-' + (index + 1));
            expect(panel?.querySelector('h3')).toHaveTextContent(round[locale]);
            expect(panel?.querySelector('.button')).toHaveAttribute(
                'href',
                `/${locale}/competitions/${round.id}`,
            );
        }
    });

    it('updates links, the visible deadline and completed rounds without a reload', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-13T21:59:59Z'));
        const { unmount } = render(
            <LiveRound locale="en" initialTime={Date.now()}>
                <RoundStatus />
                <RoundLink className="nav-cta">Enter</RoundLink>
                <RoundAction index={0} calendar="data:text/calendar,test" />
            </LiveRound>,
        );
        expect(screen.getByText('Enter')).toHaveAttribute('href', '/en/competitions/37');
        expect(screen.getByText('Add to calendar')).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(1000));
        expect(screen.getByText('Enter')).toHaveAttribute('href', '/en/competitions/38');
        expect(screen.getByText(/Ends Sunday 20 December/)).toBeInTheDocument();
        expect(screen.getByText('Final standings')).toHaveAttribute(
            'href',
            '/en/competitions/37?tab=final',
        );
        // Resuming in a later week must not combine the new deadline with the old clock.
        vi.setSystemTime(new Date('2026-12-28T22:00:00Z'));
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(screen.getByRole('timer')).toHaveTextContent('06days00hrs00min00sec');
        vi.setSystemTime(new Date('2027-01-03T22:00:00Z'));
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(screen.queryByRole('timer')).toBeNull();
        expect(screen.getByText('Competitions')).toHaveAttribute('href', '/en/competitions');
        unmount();
    });

    it.each(['ro', 'en'] as const)(
        'downloads a localized %s calendar event over New Year',
        (locale) => {
            const ics = decodeURIComponent(calendarLink(locale, 3, 0).split(',')[1]);
            expect(ics).toContain('DTSTART:20261227T220000Z\r\nDTEND:20270103T220000Z');
            expect(ics).toContain(`SUMMARY:ONIA Winter-Warmup · ${rounds[3][locale]}`);
            expect(ics).toContain(`/${locale}/competitions/40\r\n`);
        },
    );
});
