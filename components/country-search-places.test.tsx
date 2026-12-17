import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/ro.json';
import type { Country, UserProfile } from '@/lib/types';

/*
 * The four places where a person looks for a country, on a Romanian page. Each one loads the
 * list of countries and hands the language of the page to the selector by itself.
 */

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('next/navigation', () => {
    const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
    const searchParams = new URLSearchParams();
    return {
        usePathname: () => '/ro/institutions',
        useRouter: () => router,
        useSearchParams: () => searchParams,
    };
});
vi.mock('next-auth/react', () => ({
    useSession: () => ({ data: null }),
    getSession: async () => null,
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProfile: vi.fn() }),
}));
vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => currentUser,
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

import { InstitutionListView } from '@/components/institution-list-view';
import { InlineProfileEditor } from '@/components/onboarding/inline-profile-editor';
import { InstitutionSearchSelect } from '@/components/onboarding/institution-search-select';
import { SettingsView } from '@/components/settings-view';

const countries: Country[] = [
    { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
    { code: 'MD', name: 'Moldova', nameRo: 'Moldova', flagEmoji: '🇲🇩' },
    { code: 'DE', name: 'Germany', nameRo: 'Germania', flagEmoji: '🇩🇪' },
];

const profile: UserProfile = {
    userId: 'ana',
    username: 'ana',
    firstName: null,
    lastName: null,
    email: null,
    joinedAt: new Date('2026-01-10T10:00:00Z'),
    avatar: null,
    bio: null,
    location: null,
    website: null,
    github: null,
    totalScore: 0,
    problemsSolved: 0,
    averageScore: 0,
    rank: 0,
    leaderboardPlaced: false,
};

const currentUser = {
    user: { ...profile, countryCode: null, institutionCountryCode: null },
    isLoading: false,
    isAuthenticated: true,
    status: 'authenticated',
    profileStatus: 'ready',
    sessionId: 'ana',
    accessToken: null,
    error: null,
    refetch: vi.fn(),
};

async function api(input: RequestInfo | URL) {
    const { pathname } = new URL(String(input), 'http://api.test');
    if (pathname.endsWith('/countries')) return Response.json(countries);
    if (pathname.endsWith('/institutions')) {
        return Response.json({ content: [], totalElements: 0, totalPages: 0, size: 12, number: 0 });
    }
    return Response.json([]);
}

const { countries: countryTexts, settings: settingsTexts } = messages;

describe('looking for a country on a Romanian page', () => {
    beforeEach(() => vi.stubGlobal('fetch', vi.fn(api)));
    afterEach(() => vi.unstubAllGlobals());

    it.each([
        ['in the settings', settingsTexts.country, <SettingsView />],
        ['among the schools', countryTexts.country, <InstitutionListView />],
        [
            'for the school of a new account',
            countryTexts.country,
            <InstitutionSearchSelect onInstitutionSelected={vi.fn()} />,
        ],
        [
            'for the profile of a new account',
            settingsTexts.country,
            <InlineProfileEditor userProfile={profile} onSave={vi.fn()} onCancel={vi.fn()} />,
        ],
    ])('finds România by "romania" %s', async (_place, label, view) => {
        const user = userEvent.setup();
        render(
            <NextIntlClientProvider locale="ro" messages={messages} timeZone="Europe/Bucharest">
                {view}
            </NextIntlClientProvider>,
        );
        const selector = await screen.findByRole('combobox', { name: label });
        await waitFor(() => expect(selector).toBeEnabled());
        await user.click(selector);
        await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));

        await user.type(screen.getByPlaceholderText(settingsTexts.searchCountries), 'romania');
        expect(screen.getAllByRole('option')).toHaveLength(1);
        await user.click(screen.getByRole('option', { name: 'România' }));
        expect(selector).toHaveTextContent('România');
    });
});
