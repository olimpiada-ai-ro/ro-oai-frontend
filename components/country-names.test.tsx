import '@testing-library/jest-dom/vitest';

import { act, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import ar from '@/locales/ar.json';
import de from '@/locales/de.json';
import en from '@/locales/en.json';
import ka from '@/locales/ka.json';
import ro from '@/locales/ro.json';
import type { Country, CountryRanking, GenericLeaderboardEntry, UserProfile } from '@/lib/types';

/*
 * The API names countries in English, whatever the language of the page. Every place that
 * prints such a name, with what it sends: "Romania", "Moldova".
 */

const mocks = vi.hoisted(() => ({
    fetchApi: vi.fn(),
    settings: {} as Record<string, unknown>,
    trackers: { trackLeaderboard: vi.fn(), trackProfile: vi.fn(), trackProblem: vi.fn() },
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('next/navigation', () => ({
    usePathname: () => '/',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/api')>()),
    fetchApi: mocks.fetchApi,
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({ useGTMTracker: () => mocks.trackers }));
vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => ({
        user: mocks.settings,
        isLoading: false,
        isAuthenticated: true,
        status: 'authenticated',
        profileStatus: 'ready',
        sessionId: 'ana',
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

import { CountryRankingsView } from '@/components/country-rankings-view';
import { LeaderboardView } from '@/components/leaderboard-view';
import { InlineProfileEditor } from '@/components/onboarding/inline-profile-editor';
import { ProfileView } from '@/components/profile-view';
import { RatingBoardView } from '@/components/rating/rating-board-view';
import { SettingsView } from '@/components/settings-view';
import type { RatingBoard } from '@/lib/rating';

const romania: Country = { code: 'RO', name: 'Romania', flagEmoji: '🇷🇴' };
const moldova: Country = { code: 'MD', name: 'Moldova', flagEmoji: '🇲🇩' };

const pages = { ro, en, de, ka, ar };
type Page = keyof typeof pages;
const names: [Page, romania: string, moldova: string][] = [
    ['ro', 'România', 'Republica Moldova'],
    ['en', 'Romania', 'Moldova'],
    ['de', 'Rumänien', 'Republik Moldau'],
    ['ka', 'რუმინეთი', 'მოლდოვა'],
    ['ar', 'رومانيا', 'مولدوفا'],
];

function renderOn(page: Page, element: React.ReactElement) {
    return render(
        <NextIntlClientProvider locale={page} messages={pages[page]} timeZone="Europe/Bucharest">
            {element}
        </NextIntlClientProvider>,
    );
}

function ranking(rank: number, country: Country): CountryRanking {
    return {
        rank,
        countryCode: country.code,
        countryName: country.name,
        flagEmoji: country.flagEmoji,
        totalParticipants: 1183,
        totalScore: 80220.98,
        institutionCount: 120,
    };
}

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
    country: moldova,
    institution: {
        id: 5,
        name: 'Colegiul de test',
        type: 'LICEU',
        county: { id: 13, name: 'Cluj', code: 'CJ' },
        country: romania,
        memberCount: 0,
        createdAt: new Date('2026-01-10T10:00:00Z'),
    },
};

describe("countries are named in the page's language", () => {
    beforeEach(() => {
        mocks.fetchApi.mockReset().mockImplementation(async (url: string) => {
            if (url.endsWith('/countries')) return Response.json([romania, moldova]);
            return Response.json({});
        });
    });

    it.each(names)('in the ranking of countries: %s', (page, ofRomania, ofMoldova) => {
        renderOn(
            page,
            <CountryRankingsView
                rankings={[ranking(1, romania), ranking(2, moldova)]}
                isLoading={false}
                error={null}
                onRetry={vi.fn()}
            />,
        );
        const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
        expect(within(rows[0]).getByText(ofRomania)).toBeVisible();
        expect(within(rows[1]).getByText(ofMoldova)).toBeVisible();
        // The flag beside the name is not read out: the name would be said twice.
        expect(within(rows[0]).queryByRole('img')).not.toBeInTheDocument();
        // A long name may take two lines; on one it pushes the points off a phone's screen.
        expect(within(rows[1]).getByText(ofMoldova)).not.toHaveClass('truncate');
    });

    it('in English too as on the page of countries', () => {
        const others: Country[] = [
            { code: 'CZ', name: 'Czech Republic', flagEmoji: '🇨🇿' },
            { code: 'TR', name: 'Turkey', flagEmoji: '🇹🇷' },
        ];
        renderOn(
            'en',
            <CountryRankingsView
                rankings={others.map((country, i) => ranking(i + 1, country))}
                isLoading={false}
                error={null}
                onRetry={vi.fn()}
            />,
        );
        expect(screen.getByText('Czechia')).toBeVisible();
        expect(screen.getByText('Türkiye')).toBeVisible();
    });

    it.each(names)('by the flags of a leaderboard: %s', (page, ofRomania, ofMoldova) => {
        const leaderboard: GenericLeaderboardEntry[] = [romania, moldova, romania, moldova].map(
            (country, i) => ({
                rank: i + 1,
                userId: `user-${i + 1}`,
                username: `user${i + 1}`,
                totalScore: 100 - i,
                country,
            }),
        );
        renderOn(page, <LeaderboardView leaderboard={leaderboard} />);
        const table = within(screen.getByRole('table'));
        expect(table.getAllByRole('img', { name: ofRomania })).toHaveLength(2);
        expect(table.getAllByRole('img', { name: ofMoldova })).toHaveLength(2);
        // The first three again on their cards, once for phones and once for wider screens.
        const cards = screen.getAllByRole('article', { hidden: true });
        expect(cards).toHaveLength(3);
        expect(within(cards[0]).getAllByRole('img', { name: ofRomania })).toHaveLength(2);
        expect(within(cards[1]).getAllByRole('img', { name: ofMoldova })).toHaveLength(2);
    });

    it.each(names)('by the flags of the rating board: %s', (page, ofRomania) => {
        const board: RatingBoard = {
            ratedStudents: 1,
            entries: [
                {
                    place: 1,
                    userId: 'ana',
                    username: 'ana',
                    avatar: null,
                    avatarInitials: 'A',
                    country: romania,
                    level: 3,
                    identityPresentation: null,
                    rating: 1643,
                    title: 'SPECIALIST',
                    contests: 4,
                    lastDelta: 12,
                    peak: 1700,
                },
            ],
            distribution: [{ from: 1600, count: 1 }],
            titles: [],
            nextRound: null,
        };
        renderOn(page, <RatingBoardView initialBoard={board} />);
        const row = within(screen.getByRole('table')).getAllByRole('row')[1];
        expect(within(row).getByRole('img', { name: ofRomania })).toBeInTheDocument();
    });

    it.each(names)("on a profile, the institution's too: %s", (page, ofRomania, ofMoldova) => {
        renderOn(page, <ProfileView profile={profile} />);
        const about = within(screen.getByRole('complementary'));
        expect(about.getByRole('img', { name: ofMoldova })).toHaveTextContent(ofMoldova);
        expect(
            about.getByText(`${pages[page].profile.institutionCountry}: ${ofRomania} 🇷🇴`),
        ).toBeVisible();
    });

    it('on a profile as the server wrote them, where the browser has another name', async () => {
        const china: Country = { code: 'CN', name: 'China', flagEmoji: '🇨🇳' };
        const states: Country = { code: 'US', name: 'United States', flagEmoji: '🇺🇸' };
        const element = (
            <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
                <ProfileView
                    profile={{
                        ...profile,
                        country: china,
                        institution: { ...profile.institution!, country: states },
                    }}
                />
            </NextIntlClientProvider>
        );
        const container = document.body.appendChild(document.createElement('div'));
        container.innerHTML = renderToString(element);

        // Apple has its own names for China, and for the United States in Russian.
        class AppleNames extends Intl.DisplayNames {
            of(code: string) {
                return { CN: 'China mainland', US: 'United States of America' }[code] ?? code;
            }
        }
        const own = Object.getOwnPropertyDescriptor(Intl, 'DisplayNames')!;
        onTestFinished(() => {
            Object.defineProperty(Intl, 'DisplayNames', own);
            container.remove();
        });
        Object.defineProperty(Intl, 'DisplayNames', { ...own, value: AppleNames });
        const redrawn = vi.fn();
        const root = await act(async () =>
            hydrateRoot(container, element, { onRecoverableError: redrawn }),
        );
        onTestFinished(() => act(() => root.unmount()));
        expect(redrawn).not.toHaveBeenCalled();
        const about = within(container.querySelector('aside')!);
        expect(about.getByRole('img', { name: 'China' })).toHaveTextContent('China');
        expect(about.getByText(/Institution country: United States 🇺🇸/)).toBeInTheDocument();
    });

    it.each(names)('in settings: %s', async (page, ofRomania) => {
        mocks.settings = { ...profile, countryCode: 'MD', institutionCountryCode: 'RO' };
        const line = (country: string) =>
            pages[page].settings.institutionCountryInfo.replace('{country}', country);
        renderOn(page, <SettingsView />);
        // Before the list of countries is here the code is enough, and the name stays after it.
        expect(screen.getByText(line(ofRomania))).toBeInTheDocument();
        expect(mocks.fetchApi).toHaveBeenCalledWith(expect.stringMatching(/\/countries$/));
        await screen.findByText(names.find(([name]) => name === page)![2]);
        expect(screen.getByText(line(ofRomania))).toBeInTheDocument();
    });

    it.each(names)('while a profile is being filled in: %s', async (page, ofRomania) => {
        renderOn(
            page,
            <InlineProfileEditor userProfile={profile} onSave={vi.fn()} onCancel={vi.fn()} />,
        );
        expect(
            await screen.findByText(`${pages[page].settings.institutionCountry}: ${ofRomania} 🇷🇴`),
        ).toBeInTheDocument();
    });
});
