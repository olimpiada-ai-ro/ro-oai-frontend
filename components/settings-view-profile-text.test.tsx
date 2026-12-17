/**
 * The texts of a profile are one short line each (R-12): contestants kept code in their
 * profile and copied it during rounds. The backend refuses longer texts and saves every
 * text on one line; the form keeps to the same limits while one types.
 */
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import type { UserProfileSettingsResponse } from '@/lib/types';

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
import { ProtectedDataProvider } from '@/components/competition-data-provider';
import { normalizeIdentityPresentation } from '@/lib/identity-presentation';

const t = messages.settings;

function settingsUser(
    overrides: Partial<UserProfileSettingsResponse> = {},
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

describe('SettingsView - the texts of the profile', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
        refetchUserMock.mockReset().mockResolvedValue(undefined);
        fetchApiMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
            if (url.endsWith('/countries')) {
                return { ok: true, status: 200, json: async () => [] };
            }
            if (url.endsWith('/profile/settings') && init?.method === 'PUT') {
                const saved = { ...currentUser, ...JSON.parse(String(init.body)) };
                return { ok: true, status: 200, json: async () => saved };
            }
            throw new Error(`Unexpected request: ${init?.method ?? 'GET'} ${url}`);
        });
    });

    afterEach(() => {
        cleanup();
        window.sessionStorage.clear();
    });

    it('decorates both account summaries while keeping the editable username plain', async () => {
        currentUser = settingsUser();
        render(
            <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
                <ProtectedDataProvider
                    value={{
                        authenticated: true,
                        unavailable: false,
                        isProfileConfirmed: true,
                        isAnyCompetitionOngoing: false,
                        avatar: null,
                        username: currentUser.username,
                        participantName: null,
                        identityAccountId: currentUser.userId,
                        identityPresentation: normalizeIdentityPresentation({
                            title: { name: 'Administrator', color: 'RED' },
                            usernameStyle: { color: 'RED' },
                        }),
                    }}
                >
                    <SettingsView />
                </ProtectedDataProvider>
            </NextIntlClientProvider>,
        );
        expect(await screen.findAllByText('Administrator')).toHaveLength(2);
        for (const username of screen.getAllByText('testuser')) {
            expect(username).toHaveClass('user-identity-color--red');
        }
        expect(screen.getByLabelText(t.username)).toHaveValue('testuser');
    });

    it('keeps each text within the limits the backend has', () => {
        renderSettings(settingsUser());

        expect(screen.getByLabelText(t.bio)).toHaveAttribute('maxLength', '160');
        expect(screen.getByLabelText(t.firstName)).toHaveAttribute('maxLength', '64');
        expect(screen.getByLabelText(t.lastName)).toHaveAttribute('maxLength', '64');
        expect(screen.getByLabelText(t.location)).toHaveAttribute('maxLength', '100');
        expect(screen.getByLabelText(t.website)).toHaveAttribute('maxLength', '200');
        expect(screen.getByLabelText(t.github)).toHaveAttribute('maxLength', '100');
    });

    it('keeps the description on one line, typed or pasted, and saves it so', async () => {
        const user = userEvent.setup();
        renderSettings(settingsUser());
        const bio = screen.getByLabelText(t.bio);

        await user.type(bio, 'Elevă{Enter}la Cluj');
        expect(bio).toHaveValue('Elevă la Cluj');

        await user.clear(bio);
        await user.click(bio);
        await user.paste('import numpy as np\n\nfor i in range(3):\n    print(i)');
        expect(bio).toHaveValue('import numpy as np  for i in range(3):     print(i)');

        await user.click(screen.getByRole('button', { name: t.saveChanges }));
        await waitFor(() => expect(settingsRequestBody().bio).not.toMatch(/[\r\n]/));
    });

    it('leaves spaces out of the website and GitHub', async () => {
        const user = userEvent.setup();
        renderSettings(settingsUser());

        await user.type(screen.getByLabelText(t.website), 'https://example.ro/#import numpy');
        await user.type(screen.getByLabelText(t.github), 'ana popescu');

        expect(screen.getByLabelText(t.website)).toHaveValue('https://example.ro/#importnumpy');
        expect(screen.getByLabelText(t.github)).toHaveValue('anapopescu');
    });

    it('shows a description saved before on one line', () => {
        renderSettings(settingsUser({ bio: 'def f():\n    return 1\n' }));

        expect(screen.getByLabelText(t.bio)).toHaveValue('def f(): return 1');
    });
});
