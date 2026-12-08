import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import type { LiveCompetition } from '@/lib/live-competitions';

const mocks = vi.hoisted(() => ({
    pathname: '/ro/problems',
    live: [] as LiveCompetition[],
    serverNow: '2026-12-09T00:00:00.000Z' as string | null,
    track: vi.fn(() => Promise.resolve()),
}));

vi.mock('next-intl', () => ({ useLocale: () => 'ro' }));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ liveCompetitions: mocks.live, serverNow: mocks.serverNow }),
}));

vi.mock('@/lib/analytics/later', () => ({ trackEventLater: mocks.track }));

vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
}));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');

    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
        usePathname: () => mocks.pathname,
    };
});

import { LiveCompetitionNotice } from '@/components/live/live-competition-notice';

const labels = {
    region: 'În desfășurare acum',
    badge: 'În desfășurare',
    ends: 'Se termină',
    join: 'Înscrie-te la competiție',
    continue: 'Continuă',
    viewAll: 'Vezi toate competițiile',
    close: 'Închide',
};

const warmup: LiveCompetition = {
    id: 37,
    name: 'ONIA Winter-Warmup #1',
    description: 'Etichete încurcate, date lipsă și o prognoză buclucașă.',
    startTime: '2026-12-06T22:00:00Z',
    endTime: '2026-12-13T21:59:59Z',
    joined: false,
};
const arena: LiveCompetition = {
    id: 31,
    name: 'IOAI 2026 — Ziua 1 · Antrenament',
    description: '',
    startTime: '2026-08-13T13:25:00Z',
    endTime: '2026-12-31T21:59:00Z',
    joined: false,
};
const arenaTwo: LiveCompetition = { ...arena, id: 32, name: 'IOAI 2026 — Ziua 2 · Antrenament' };

function renderNotice(initialDismissedIds: number[] = []) {
    return render(
        <LiveCompetitionNotice labels={labels} initialDismissedIds={initialDismissedIds} />,
    );
}

function clearCookies() {
    for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0]?.trim();
        if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
    }
}

describe('LiveCompetitionNotice', () => {
    beforeEach(() => {
        mocks.pathname = '/ro/problems';
        mocks.live = [warmup, arena, arenaTwo];
        mocks.serverNow = '2026-12-09T00:00:00.000Z';
        mocks.track.mockClear();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-09T00:00:01.000Z'));
        clearCookies();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('says which competition runs now, how long it stays open, and leads to it', () => {
        renderNotice();

        const notice = screen.getByRole('complementary', { name: 'În desfășurare acum' });
        const link = within(notice).getByRole('link', { name: /ONIA Winter-Warmup #1/ });

        expect(link).toHaveAttribute('href', '/competitions/37');
        expect(link).toHaveTextContent('În desfășurare');
        expect(link).toHaveTextContent('Se termină peste 4 zile');
        expect(link).toHaveTextContent('Înscrie-te la competiție');
    });

    it('invites a participant to continue instead of joining again', () => {
        mocks.live = [{ ...warmup, joined: true }];
        renderNotice();

        const link = screen.getByRole('link', { name: /ONIA Winter-Warmup #1/ });
        expect(link).toHaveTextContent('Continuă');
        expect(link).not.toHaveTextContent('Înscrie-te');
    });

    it('counts the other running competitions and leads to all of them', () => {
        renderNotice();

        const more = screen.getByRole('link', { name: 'Vezi toate competițiile (+2)' });
        expect(more).toHaveAttribute('href', '/competitions');
        expect(more).toHaveTextContent('+2');
    });

    it('has no count when a single competition runs', () => {
        mocks.live = [warmup];
        renderNotice();

        expect(screen.queryByRole('link', { name: /Vezi toate competițiile/ })).toBeNull();
    });

    it('is absent when nothing runs', () => {
        mocks.live = [];
        const { container } = renderNotice();

        expect(container).toBeEmptyDOMElement();
    });

    it('is absent when the page came without the server’s clock', () => {
        mocks.serverNow = null;
        const { container } = renderNotice();

        expect(container).toBeEmptyDOMElement();
    });

    it.each(['/ro/competitions', '/ro/competitions/37', '/competitions/37', '/en/login'])(
        'stays away from %s',
        (pathname) => {
            mocks.pathname = pathname;
            const { container } = renderNotice();

            expect(container).toBeEmptyDOMElement();
        },
    );

    it.each(['/ro', '/', '/ro/problems/374', '/en/articles', '/ro/leaderboard'])(
        'shows on %s',
        (pathname) => {
            mocks.pathname = pathname;
            renderNotice();

            expect(screen.getByRole('complementary')).toBeInTheDocument();
        },
    );

    it('skips a competition that ended before the page was read', () => {
        mocks.serverNow = '2026-12-20T00:00:00.000Z';
        vi.setSystemTime(new Date('2026-12-20T00:00:01.000Z'));
        renderNotice();

        expect(screen.queryByText('ONIA Winter-Warmup #1')).toBeNull();
        expect(screen.getByRole('link', { name: /IOAI 2026 — Ziua 1/ })).toHaveAttribute(
            'href',
            '/competitions/31',
        );
        expect(screen.getByRole('link', { name: 'Vezi toate competițiile (+1)' })).toBeTruthy();
    });

    it('stays closed for a reader who closed it for everything that runs', () => {
        const { container } = renderNotice([37, 31, 32]);

        expect(container).toBeEmptyDOMElement();
    });

    it('returns when a competition starts after the reader closed it', () => {
        renderNotice([31, 32]);

        expect(screen.getByRole('link', { name: /ONIA Winter-Warmup #1/ })).toBeInTheDocument();
    });

    it('closes for every running competition at once, and remembers it', () => {
        const { container } = renderNotice();

        fireEvent.click(screen.getByRole('button', { name: 'Închide' }));

        // Not replaced by the next competition in line.
        expect(container).toBeEmptyDOMElement();
        expect(document.cookie).toContain('live-notice-dismissed=37.31.32');
    });

    it('keeps earlier dismissals when closing again for a new competition', () => {
        renderNotice([31, 32]);

        fireEvent.click(screen.getByRole('button', { name: 'Închide' }));

        const stored = document.cookie.match(/live-notice-dismissed=([\d.]+)/)?.[1] ?? '';
        expect(stored.split('.').sort()).toEqual(['31', '32', '37']);
    });

    it('reports a click and a dismissal, with where it happened', () => {
        renderNotice();

        fireEvent.click(screen.getByRole('link', { name: /ONIA Winter-Warmup #1/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Închide' }));

        expect(mocks.track).toHaveBeenCalledWith(
            expect.objectContaining({
                properties: { from: '/problems', to: '/competitions/37', section: 'live_notice' },
            }),
        );
        expect(mocks.track).toHaveBeenCalledWith(
            expect.objectContaining({
                properties: expect.objectContaining({ section: 'live_notice_dismiss' }),
            }),
        );
    });

    it('gives its controls names and room for a finger', () => {
        renderNotice();

        const close = screen.getByRole('button', { name: 'Închide' });
        expect(close.className).toContain('min-h-11');
        expect(close.className).toContain('min-w-11');
        // The dot only decorates the label beside it.
        for (const dot of document.querySelectorAll('[data-live-dot]')) {
            expect(dot).toHaveAttribute('aria-hidden', 'true');
        }
    });
});
