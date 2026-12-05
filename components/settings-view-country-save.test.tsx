/**
 * Saving the country from the Settings form.
 *
 * `PUT /profile/settings` reads a null `countryCode` as "leave unchanged" (partial updates
 * such as the onboarding language sync rely on it) and only a blank one as "clear". The
 * country selector clears with `onChange(null)`, so the form must send a cleared country
 * as `''`, or the save keeps the old country and the form shows it again.
 */
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import type { Country, UserProfileSettingsResponse } from '@/lib/types';

const fetchApiMock = vi.hoisted(() => vi.fn());
const refetchUserMock = vi.hoisted(() => vi.fn());
let currentUser: UserProfileSettingsResponse;

vi.mock('@/lib/api', () => ({ fetchApi: fetchApiMock }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'platform-sans', variable: '--font-platform-sans' }),
    Unbounded: () => ({ className: 'platform-display', variable: '--font-platform-display' }),
}));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');
    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => ({
        user: currentUser,
        isLoading: false,
        isAuthenticated: true,
        status: 'authenticated',
        profileStatus: 'ready',
        sessionId: currentUser.userId,
        accessToken: null,
        error: null,
        refetch: refetchUserMock,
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

const t = messages.settings;

const countries: Country[] = [
    { code: 'MD', name: 'Moldova', flagEmoji: '🇲🇩' },
    { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
];

function settingsUser(
    overrides: Partial<UserProfileSettingsResponse>,
): UserProfileSettingsResponse {
    return {
        userId: 'user-123',
        username: 'testuser',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        avatar: '',
        location: '',
        website: '',
        github: '',
        bio: '',
        countryCode: null,
        institutionCountryCode: null,
        isPublic: true,
        visibleInLeaderboards: true,
        publicSubmissionHistory: false,
        emailPublic: false,
        namePublic: false,
        ...overrides,
    };
}

/** Like `UserProfileService.updateSettings`: null or missing keeps the country, blank clears it. */
function savedSettings(body: Record<string, unknown>): UserProfileSettingsResponse {
    const requested = body.countryCode;
    const countryCode =
        typeof requested === 'string'
            ? requested.trim() || null
            : (currentUser.countryCode ?? null);
    return { ...currentUser, ...body, countryCode };
}

function settingsRequestBody(): Record<string, unknown> {
    const call = fetchApiMock.mock.calls.find(
        ([url, init]) => String(url).endsWith('/profile/settings') && init?.method === 'PUT',
    );
    expect(call, 'PUT /profile/settings was not sent').toBeDefined();
    return JSON.parse(call![1].body);
}

function renderSettings(user: UserProfileSettingsResponse) {
    currentUser = user;
    render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <SettingsView />
        </NextIntlClientProvider>,
    );
}

async function findCountrySelector(expectedText: string) {
    const selector = await screen.findByRole('combobox', { name: t.country });
    await waitFor(() => expect(selector).toHaveTextContent(expectedText));
    return selector;
}

describe('SettingsView - saving the country', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
        refetchUserMock.mockReset().mockResolvedValue(undefined);
        fetchApiMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
            if (url.endsWith('/countries')) {
                return { ok: true, status: 200, json: async () => countries };
            }
            if (url.endsWith('/profile/settings') && init?.method === 'PUT') {
                const saved = savedSettings(JSON.parse(String(init.body)));
                return { ok: true, status: 200, json: async () => saved };
            }
            throw new Error(`Unexpected request: ${init?.method ?? 'GET'} ${url}`);
        });
    });

    afterEach(() => {
        cleanup();
        window.sessionStorage.clear();
    });

    it('sends a blank countryCode after the country is cleared, and shows no country once saved', async () => {
        const user = userEvent.setup();
        renderSettings(settingsUser({ countryCode: 'RO' }));
        const selector = await findCountrySelector('Romania');

        await user.click(screen.getByRole('button', { name: t.clearCountry }));
        expect(selector).toHaveTextContent(t.selectCountry);

        await user.click(screen.getByRole('button', { name: t.saveChanges }));

        await waitFor(() => expect(settingsRequestBody()).toMatchObject({ countryCode: '' }));
        expect(await screen.findByRole('status')).toHaveTextContent(messages.common.success);
        expect(screen.getByRole('combobox', { name: t.country })).toHaveTextContent(
            t.selectCountry,
        );
        expect(screen.getByRole('combobox', { name: t.country })).not.toHaveTextContent('Romania');
    });

    it('still sends the selected country code when another field changes', async () => {
        const user = userEvent.setup();
        renderSettings(settingsUser({ countryCode: 'RO', location: 'Cluj' }));
        await findCountrySelector('Romania');

        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await user.click(screen.getByRole('button', { name: t.saveChanges }));

        await waitFor(() =>
            expect(settingsRequestBody()).toMatchObject({
                countryCode: 'RO',
                location: 'Cluj-Napoca',
            }),
        );
        expect(await screen.findByRole('status')).toHaveTextContent(messages.common.success);
        expect(screen.getByRole('combobox', { name: t.country })).toHaveTextContent('Romania');
    });
});
