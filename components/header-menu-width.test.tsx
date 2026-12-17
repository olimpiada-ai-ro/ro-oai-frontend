// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { afterEach, describe, expect, it, vi } from 'vitest';

import tailwindConfig from '@/tailwind.config';

vi.mock('next/dynamic', () => ({
    default: () => () => null,
}));

vi.mock('next/image', () => ({
    default: () => <span aria-hidden="true" />,
}));

vi.mock('next-intl', () => ({
    useLocale: () => 'ro',
    useTranslations: () => (key: string) =>
        ({
            'common.appName': 'MLCompete',
            'header.openMenu': 'Open menu',
        })[key] ?? key,
}));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({
        authenticated: true,
        isProfileConfirmed: true,
        isAnyCompetitionOngoing: false,
    }),
}));

vi.mock('@/components/language-selector', () => ({
    LanguageSelector: () => <button type="button">Language</button>,
}));

vi.mock('@/components/notification-badge', () => ({
    NotificationBadge: () => <button type="button">Notifications</button>,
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

describe('the header menu on a phone or tablet', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
    });

    it('stays 26rem wide where the side sheet would stop at 24rem', async () => {
        const user = userEvent.setup();
        render(<Header />);
        const desktopNavigation = screen.getByRole('navigation', { name: 'MLCompete' });
        const [menuButton] = screen
            .getAllByRole('button', { name: 'Open menu' })
            .filter((button) => !desktopNavigation.contains(button));
        await user.click(menuButton);
        const menu = await screen.findByRole('dialog');

        // Its classes as the site's Tailwind builds them, on jsdom's window of 1024 pixels:
        // wide enough for the sheet's own `sm:` limit.
        const { css } = await postcss([
            tailwindcss({
                ...tailwindConfig,
                content: [{ raw: document.body.innerHTML, extension: 'html' }],
            }),
        ]).process('@tailwind utilities', { from: undefined });
        const style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);

        expect(within(menu).getAllByRole('link').length).toBeGreaterThan(0);
        expect(getComputedStyle(menu).maxWidth).toBe('none');
        expect(getComputedStyle(menu).width).toBe('416px');
    });
});
