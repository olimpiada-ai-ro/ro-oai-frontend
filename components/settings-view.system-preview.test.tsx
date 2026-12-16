// @vitest-environment jsdom
import { DirectionProvider } from '@radix-ui/react-direction';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import tailwindConfig from '@/tailwind.config';

vi.mock('@/lib/api', () => ({ fetchApi: async () => new Response('[]') }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'platform-sans', variable: '--font-platform-sans' }),
    Unbounded: () => ({ className: 'platform-display', variable: '--font-platform-display' }),
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, ...props }: React.ComponentProps<'a'>) => <a href={String(href)} {...props} />,
}));
vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => ({
        user: { userId: 'user-1', username: 'ana', email: 'ana@example.test', avatar: '', bio: '' },
        isLoading: false,
        isAuthenticated: true,
        status: 'authenticated',
        profileStatus: 'ready',
        sessionId: 'user-1',
        accessToken: null,
        error: null,
        refetch: vi.fn(),
    }),
}));
vi.mock('@/components/providers/appearance-provider', () => ({
    useAppearance: () => ({
        uiTheme: 'onia-v2',
        colorMode: 'system',
        resolvedColorMode: 'light',
        syncStatus: 'idle',
        setInterfaceTheme: vi.fn(),
        setColorMode: vi.fn(),
    }),
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProfile: vi.fn() }),
}));

import { SettingsView } from '@/components/settings-view';

describe('the preview of the "System" colours', () => {
    beforeAll(() => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            },
        );
    });
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
        document.documentElement.removeAttribute('dir');
    });

    it.each([
        ['ltr', { light: 'left', dark: 'right' }],
        ['rtl', { light: 'right', dark: 'left' }],
    ] as const)('is half light and half dark, side by side: %s', async (direction, sides) => {
        document.documentElement.dir = direction;
        const user = userEvent.setup();
        render(
            <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
                {/* As the locale layout does. */}
                <DirectionProvider dir={direction}>
                    <SettingsView />
                </DirectionProvider>
            </NextIntlClientProvider>,
        );
        await user.click(screen.getByRole('tab', { name: /^Appearance/ }));
        const choice = await screen.findByRole('radio', { name: messages.settings.themeSystem });
        const [light, dark] = choice.firstElementChild!.children;

        // Its classes as the site's Tailwind builds them.
        const { css } = await postcss([
            tailwindcss({
                ...tailwindConfig,
                content: [{ raw: choice.outerHTML, extension: 'html' }],
            }),
        ]).process('@tailwind utilities', { from: undefined });
        const style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);

        for (const [half, side] of [
            [light, sides.light],
            [dark, sides.dark],
        ] as const) {
            const { position, width, left, right } = getComputedStyle(half);
            expect(position).toBe('absolute');
            expect(width).toBe('50%');
            expect({ left, right }).toEqual(
                side === 'left' ? { left: '0px', right: 'auto' } : { left: 'auto', right: '0px' },
            );
        }
    });
});
