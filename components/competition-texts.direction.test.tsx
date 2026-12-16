import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';
import type { RatingChange } from '@/lib/rating';
import type { SimulationState } from '@/lib/simulation';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/hooks/use-locale', () => ({ useLocale: () => ({ locale: 'ar' }) }));
vi.mock('@/hooks/use-onboarding-progress', () => ({ useOnboardingProgress: () => ({}) }));
vi.mock('next/navigation', () => ({ usePathname: () => '/ar/competitions/38' }));
// A drawing, with no size here.
vi.mock('@/components/rating/rating-chart', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/components/rating/rating-chart')>()),
    RatingChart: () => null,
}));

import { CompetitionList } from '@/components/competition-list';
import { CompetitionSeriesView } from '@/components/competition-series-view';
import { CompetitionSimulationCard } from '@/components/competition-simulation-card';
import { JoinCompetition } from '@/components/join-competition';
import { NextRatedRound } from '@/components/rating/next-rated-round';
import { ProfileRatingCard } from '@/components/rating/profile-rating-card';

const times = { startTime: '2026-12-14T10:00:00Z', endTime: '2026-12-21T10:00:00Z' };

describe('rounds without an Arabic translation on the Arabic site', () => {
    afterEach(cleanup);

    it('run from left to right in the list of rounds', () => {
        renderOnArabicPage(
            <CompetitionList
                competitions={[
                    {
                        ...times,
                        id: 38,
                        name: 'Winter-Warmup (second round)',
                        shortDescription: 'How cold is the fridge?',
                        competitionType: 'CASUAL',
                        joined: false,
                        highlighted: false,
                        parentSeries: { id: 8, name: 'IOAI (2026)', mode: 'MULTI_ROUND' },
                    },
                ]}
            />,
        );
        expect(directionOf('Winter-Warmup (second round)')).toBe('ltr');
        expect(directionOf('How cold is the fridge?')).toBe('ltr');
        // On the mark of the series the round belongs to.
        expect(directionOf('IOAI (2026)')).toBe('ltr');
    });

    it('run from left to right on the page of their series', () => {
        const score = (id: number, name: string) => ({ id, competitionId: 11, name, score: 50 });
        renderOnArabicPage(
            <CompetitionSeriesView
                locale="ar"
                series={{
                    ...times,
                    id: 8,
                    name: 'IOAI (2026)',
                    shortDescription: 'Șase probe, două zile.',
                    description: '<p>Ce urmează?</p><ul><li>Ziua 1 (trei probe).</li></ul>',
                    mode: 'MULTI_ROUND',
                    isPrivate: false,
                    children: [
                        {
                            ...times,
                            id: 11,
                            name: 'Ziua 1 (antrenament)',
                            shortDescription: 'De unde începi?',
                            displayOrder: 1,
                            problemCount: 1,
                            status: 'FINISHED',
                            competitionType: 'CASUAL',
                        },
                    ],
                }}
                leaderboard={{
                    mode: 'MULTI_ROUND',
                    combined: [
                        {
                            rank: 1,
                            user: { id: 'u1', username: 'ana', identityPresentation: null },
                            totalScore: 50,
                            rounds: [score(11, 'Prima zi!')],
                            problems: [score(3, 'Iris (ușor)')],
                        },
                    ],
                    children: [
                        {
                            competitionId: 12,
                            competitionName: 'Ziua 2 (finala)',
                            complete: true,
                            entries: [],
                        },
                    ],
                }}
                messages={
                    new Proxy(
                        { modes: {}, tabs: {} },
                        {
                            get: (texts, key) =>
                                key === 'modes' || key === 'tabs'
                                    ? texts[key]
                                    : [
                                            'events',
                                            'problems',
                                            'roundLabel',
                                            'divisionLabel',
                                        ].includes(String(key))
                                      ? () => 'نص'
                                      : 'نص',
                        },
                    ) as Parameters<typeof CompetitionSeriesView>[0]['messages']
                }
            />,
        );
        for (const text of [
            'IOAI (2026)',
            'Șase probe, două zile.',
            'Ce urmează?',
            'Ziua 1 (trei probe).',
            'Ziua 1 (antrenament)',
            'De unde începi?',
            'Ziua 2 (finala)',
        ]) {
            expect(directionOf(text), text).toBe('ltr');
        }
        // Its blocks begin on the left too, with the marks of their lists.
        expect(screen.getByText('Ce urmează?').parentElement).toHaveProperty(
            'className',
            expect.stringMatching(/\btext-start\b/),
        );
        // Over the columns of the table, and on a phone beside each score. There they are cut to
        // one line: from the other side it is the beginning that would go.
        for (const text of ['Prima zi!', 'Iris (ușor)']) {
            expect(
                screen.getAllByText(text).map((one) => one.closest('th, dt')!.tagName),
                text,
            ).toEqual(['DT', 'TH']);
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right where one joins them', () => {
        renderOnArabicPage(
            <JoinCompetition
                competition={{
                    id: 38,
                    name: 'Winter-Warmup (second round)',
                    isPrivate: false,
                    antiCheatEnabled: false,
                    hasInstitution: true,
                    joined: false,
                }}
            />,
        );
        expect(directionOf('Winter-Warmup (second round)')).toBe('ltr');
        // Under the title, in the middle of an Arabic sentence.
        expect(document.body.textContent).toContain(setApart('Winter-Warmup (second round)'));
    });

    it('run from left to right as the next rated one', () => {
        renderOnArabicPage(
            <NextRatedRound
                round={{
                    competitionId: 38,
                    name: 'Runda de iarnă (a doua)',
                    nameEn: 'Winter round (second)',
                    start: times.startTime,
                    end: times.endTime,
                    weight: 1,
                }}
            />,
        );
        expect(directionOf('Runda de iarnă (a doua)')).toBe('ltr');
    });

    it('run from left to right in the history of a rating', () => {
        const change: RatingChange = {
            competitionId: 11,
            competitionName: 'Etapa locală (clasele 11-12)',
            competitionNameEn: 'Local stage (grades 11-12)',
            date: '2026-02-14T10:00:00Z',
            ratingBefore: 1000,
            ratingAfter: 1402,
            delta: 402,
            rank: 62,
            fieldSize: 217,
            performance: 1718,
            titleBefore: null,
            titleAfter: 'PRACTITIONER',
            first: true,
            low: 1449,
            high: 1863,
            weight: 1,
            score: 200,
        };
        renderOnArabicPage(
            <ProfileRatingCard
                profile={{
                    rating: 1402,
                    title: 'PRACTITIONER',
                    peak: 1402,
                    peakTitle: 'PRACTITIONER',
                    contests: 1,
                    history: [change],
                    place: 5,
                    ratedStudents: 357,
                    low: 1300,
                    high: 1500,
                    bestPerformance: 1718,
                    start: 1000,
                    nextRound: null,
                }}
            />,
        );
        expect(directionOf('Etapa locală (clasele 11-12)')).toBe('ltr');
    });

    it('have the names of their problems from left to right in a simulation', () => {
        const state: SimulationState = {
            competitionId: 38,
            eligible: true,
            reason: null,
            durationMinutes: 90,
            officialParticipants: 217,
            serverTime: times.startTime,
            running: {
                id: 7,
                competitionId: 38,
                startedAt: times.startTime,
                endsAt: times.endTime,
                finishedAt: null,
                status: 'RUNNING',
                totalScore: 0,
                pendingSubmissions: 0,
                problems: [
                    {
                        problemId: 93,
                        title: 'Iris (ușor)',
                        titleEn: 'Iris (easy)',
                        score: null,
                        submissions: 0,
                        pending: 0,
                        submissionLimit: 20,
                        officialTopScore: 100,
                    },
                ],
                result: null,
            },
            finished: [],
            runningElsewhereCompetitionId: null,
        };
        renderOnArabicPage(<CompetitionSimulationCard initialState={state} signedIn />);
        expect(directionOf('Iris (easy)')).toBe('ltr');
    });
});
