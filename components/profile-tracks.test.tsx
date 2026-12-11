import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import type { UserLevel } from '@/lib/level/types';
import type { RatingChange, RatingProfile } from '@/lib/rating';
import type { UserProfile } from '@/lib/types';

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { ProfileTracks } from '@/components/profile-tracks';

const change = (over: Partial<RatingChange>): RatingChange => ({
    competitionId: 11,
    competitionName: 'Etapa locală',
    competitionNameEn: 'Local stage',
    date: '2026-02-14T10:00:00Z',
    ratingBefore: 1000,
    ratingAfter: 1402,
    delta: 402,
    rank: 62,
    fieldSize: 217,
    performance: 2335,
    titleBefore: null,
    titleAfter: 'PRACTITIONER',
    first: true,
    low: 1449,
    high: 1863,
    weight: 1,
    score: 200,
    ...over,
});

const rated: RatingProfile = {
    rating: 2113,
    title: 'CANDIDATE_MASTER',
    peak: 2140,
    peakTitle: 'CANDIDATE_MASTER',
    contests: 2,
    history: [
        change({}),
        change({
            competitionId: 26,
            competitionName: 'Temă IOAI',
            competitionNameEn: null,
            ratingBefore: 2140,
            ratingAfter: 2113,
            delta: -27,
            performance: 1900,
            titleBefore: 'CANDIDATE_MASTER',
            titleAfter: 'CANDIDATE_MASTER',
            first: false,
        }),
    ],
    place: 5,
    ratedStudents: 357,
    low: 2041,
    high: 2217,
    bestPerformance: 2335,
    start: 1000,
    nextRound: null,
};

const unrated: RatingProfile = {
    ...rated,
    rating: null,
    title: null,
    peak: null,
    peakTitle: null,
    contests: 0,
    history: [],
    place: null,
};

const nextRound = {
    competitionId: 38,
    name: 'Runda de iarnă',
    nameEn: null,
    start: '2126-12-13T22:00:00Z',
    end: '2126-12-20T21:59:59Z',
    weight: 1,
};

const level: UserLevel = {
    userId: 'ana',
    level: 21,
    totalXp: 3760,
    tier: 'EXPERT',
    tierName: 'Gold',
    progress: {
        currentXpInLevel: 167,
        xpNeededForNextLevel: 482,
        percentage: 34.6,
        isMaxLevel: false,
    },
};

const person = {
    userId: 'ana',
    username: 'ana',
    totalScore: 10681.59,
    problemsSolved: 114,
    averageScore: 93.7,
    rank: 1,
    leaderboardPlaced: true,
} as UserProfile;

function renderTracks({
    profile = person,
    rating = rated,
    userLevel = level,
    isOwnProfile = false,
    locale = 'ro',
}: {
    profile?: UserProfile;
    rating?: RatingProfile | null;
    userLevel?: UserLevel | null;
    isOwnProfile?: boolean;
    locale?: 'ro' | 'en';
} = {}) {
    return render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'ro' ? roMessages : enMessages}
            timeZone="Europe/Bucharest"
        >
            <ProfileTracks
                profile={profile}
                rating={rating}
                userLevel={userLevel ?? undefined}
                isOwnProfile={isOwnProfile}
            />
        </NextIntlClientProvider>,
    );
}

const competition = () => screen.getByRole('region', { name: /Competiție|Competition/ });
const practice = () => screen.queryByRole('region', { name: /Antrenament|Practice/ });
const stat = (card: HTMLElement, label: string) =>
    within(card).getByText(label).parentElement as HTMLElement;

describe('ProfileTracks', () => {
    it('keeps the rating and the level apart, each in a card of its own', () => {
        renderTracks();

        expect(within(competition()).getByTestId('rating-current')).toHaveTextContent('2113');
        expect(competition()).toHaveTextContent('Candidat Maestru');
        expect(competition()).not.toHaveTextContent('Nivel');
        expect(competition()).not.toHaveTextContent('XP');

        expect(practice()).toHaveTextContent('Nivel21');
        expect(practice()).toHaveTextContent('Aur');
        expect(practice()).toHaveTextContent('3.760 XP');
        expect(practice()).toHaveTextContent('nu schimbă ratingul');
        expect(practice()).not.toHaveTextContent('2113');
        expect(
            screen.getByRole('link', { name: 'Rating sau nivel: care e diferența?' }),
        ).toHaveAttribute('href', '/rating');
    });

    it('shows the next step up in both', () => {
        renderTracks();

        expect(competition()).toHaveTextContent('Încă 87 de puncte până la Maestru');
        const title = within(competition()).getByRole('progressbar');
        expect(title).toHaveAttribute('aria-valuemin', '2000');
        expect(title).toHaveAttribute('aria-valuemax', '2200');
        expect(title).toHaveAttribute('aria-valuenow', '2113');

        expect(practice()).toHaveTextContent('Încă 315 XP până la nivelul 22');
        const xp = within(practice() as HTMLElement).getByRole('progressbar');
        expect(xp).toHaveAttribute('aria-valuemax', '482');
        expect(xp).toHaveAttribute('aria-valuenow', '167');
    });

    it('says so at the top of either', () => {
        renderTracks({
            rating: { ...rated, rating: 2455, title: 'GRANDMASTER' },
            userLevel: {
                ...level,
                level: 50,
                tier: 'LEGEND',
                progress: { ...level.progress, isMaxLevel: true },
            },
        });

        expect(competition()).toHaveTextContent('Cel mai înalt titlu');
        expect(practice()).toHaveTextContent(roMessages.level.maxLevel);
        expect(practice()).not.toHaveTextContent('51');
    });

    it('tells how the last round went and where the rating stands', () => {
        renderTracks();

        expect(competition()).toHaveTextContent('−27');
        expect(competition()).toHaveTextContent('a coborât 27 de puncte');
        expect(competition()).toHaveTextContent('față de runda trecută');
        expect(stat(competition(), 'Maxim')).toHaveTextContent('2140');
        expect(stat(competition(), 'Loc')).toHaveTextContent('#5din 357 · primii 2%');
        expect(stat(competition(), 'Runde')).toHaveTextContent('2');
        expect(stat(competition(), 'Cea mai bună rundă')).toHaveTextContent('2335Etapa locală');
    });

    it('calls a first rating that, not a gain', () => {
        renderTracks({ rating: { ...rated, history: [change({})] } });

        expect(competition()).toHaveTextContent('primul rating');
        expect(competition()).not.toHaveTextContent('402');
    });

    it('keeps the place of someone who stays off leaderboards to itself', () => {
        renderTracks({ rating: { ...rated, place: null } });

        expect(competition()).toHaveTextContent('nu apare în clasamente');
        expect(competition()).not.toHaveTextContent('#');
    });

    it('counts the points as practice, with a place of their own', () => {
        renderTracks();

        const card = practice() as HTMLElement;
        expect(stat(card, 'Puncte')).toHaveTextContent('10.681,59');
        expect(within(card).getByRole('link', { name: '#1' })).toHaveAttribute(
            'href',
            '/leaderboard?view=points',
        );
        expect(stat(card, 'Probleme rezolvate')).toHaveTextContent('114');
        expect(stat(card, 'Scor mediu')).toHaveTextContent('93,7%');
    });

    it('leaves out what it does not know about practice', () => {
        const points = renderTracks({ userLevel: null });
        expect(practice()).not.toHaveTextContent('XP');
        expect(practice()).toHaveTextContent('10.681,59');
        points.unmount();

        const xp = renderTracks({ profile: { ...person, leaderboardPlaced: false } });
        expect(practice()).toHaveTextContent('3.760 XP');
        expect(practice()).not.toHaveTextContent('Loc după puncte');
        xp.unmount();

        renderTracks({ profile: { ...person, leaderboardPlaced: false }, userLevel: null });
        expect(practice()).not.toBeInTheDocument();
        expect(competition()).toBeInTheDocument();
    });

    it('explains a missing rating, and invites its owner to the next round', () => {
        const own = renderTracks({ rating: { ...unrated, nextRound }, isOwnProfile: true });
        expect(competition()).toHaveTextContent('Fără rating încă');
        expect(competition()).toHaveTextContent(
            'Ratingul apare după prima rundă cu rating la care participi. Toată lumea pornește de la 1000.',
        );
        expect(within(competition()).getByRole('link', { name: 'Vezi runda' })).toHaveAttribute(
            'href',
            '/competitions/38',
        );
        own.unmount();

        renderTracks({ rating: { ...unrated, nextRound } });
        expect(competition()).toHaveTextContent('Ratingul apare după prima rundă cu rating.');
        expect(screen.queryByRole('link', { name: 'Vezi runda' })).not.toBeInTheDocument();
    });

    it('says when the rating could not be loaded', () => {
        renderTracks({ rating: null });
        expect(competition()).toHaveTextContent('Nu am putut încărca ratingul.');
        expect(practice()).toHaveTextContent('Nivel21');
    });

    it('names the best round in English for an English reader, where it has a name', () => {
        renderTracks({ locale: 'en' });
        expect(stat(competition(), 'Best round')).toHaveTextContent('Local stage');
        expect(competition()).toHaveTextContent('87 points to Master');
    });
});
