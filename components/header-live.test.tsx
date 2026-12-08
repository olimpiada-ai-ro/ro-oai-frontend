import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import type { LiveCompetition } from '@/lib/live-competitions';

const mocks = vi.hoisted(() => ({
    live: [] as LiveCompetition[],
    serverNow: '2026-12-09T00:00:00.000Z' as string | null,
    restricted: false,
}));

vi.mock('next/dynamic', () => ({
    default: () => () => null,
}));

vi.mock('next/image', () => ({
    default: () => <span aria-hidden="true" />,
}));

vi.mock('next-intl', () => ({
    useLocale: () => 'ro',
    useTranslations: () => (key: string, values?: Record<string, unknown>) =>
        key === 'header.liveCompetitions'
            ? `În desfășurare: ${values?.count}`
            : ({
                  'common.appName': 'MLCompete',
                  'header.openMenu': 'Deschide meniul',
                  'navigation.competitions': 'Competiții',
                  'navigation.problems': 'Probleme',
              }[key] ?? key),
}));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({
        authenticated: false,
        isProfileConfirmed: false,
        isAnyCompetitionOngoing: mocks.restricted,
        liveCompetitions: mocks.live,
        serverNow: mocks.serverNow,
    }),
}));

vi.mock('@/components/language-selector', () => ({
    LanguageSelector: () => <button type="button">Language</button>,
}));

vi.mock('@/components/theme-toggle', () => ({
    ThemeToggle: () => <button type="button">Theme</button>,
}));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');

    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
        usePathname: () => '/ro/problems',
    };
});

vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
}));

import { Header } from '@/components/header';

const warmup: LiveCompetition = {
    id: 37,
    name: 'ONIA Winter-Warmup #1',
    description: '',
    startTime: '2026-12-06T22:00:00Z',
    endTime: '2026-12-13T21:59:59Z',
    joined: false,
};

function competitionsLink() {
    const navigation = screen.getByRole('navigation', { name: 'MLCompete' });
    return within(navigation).getByRole('link', { name: /Competiții/ });
}

describe('Header: competitions that run now', () => {
    beforeEach(() => {
        mocks.live = [];
        mocks.serverNow = '2026-12-09T00:00:00.000Z';
        mocks.restricted = false;
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-09T00:00:01.000Z'));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('marks the competitions entry and says how many run', () => {
        mocks.live = [warmup, { ...warmup, id: 31, endTime: '2026-12-31T21:59:00Z' }];
        render(<Header />);

        const link = competitionsLink();
        expect(link).toHaveAccessibleName('Competiții (În desfășurare: 2)');
        expect(link.querySelector('[data-live-dot]')).toHaveAttribute('aria-hidden', 'true');
    });

    it('marks no other entry', () => {
        mocks.live = [warmup];
        render(<Header />);

        const navigation = screen.getByRole('navigation', { name: 'MLCompete' });
        const problems = within(navigation).getByRole('link', { name: /Probleme/ });
        expect(problems.querySelector('[data-live-dot]')).toBeNull();
        expect(navigation.querySelectorAll('[data-live-dot]')).toHaveLength(1);
    });

    it('leaves the entry plain when nothing runs', () => {
        render(<Header />);

        const link = competitionsLink();
        expect(link).toHaveAccessibleName('Competiții');
        expect(link.querySelector('[data-live-dot]')).toBeNull();
    });

    it('stops counting a competition that has ended', () => {
        mocks.live = [warmup];
        mocks.serverNow = '2026-12-14T00:00:00.000Z';
        vi.setSystemTime(new Date('2026-12-14T00:00:01.000Z'));
        render(<Header />);

        expect(competitionsLink().querySelector('[data-live-dot]')).toBeNull();
    });
});
