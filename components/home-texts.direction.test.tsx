import { cleanup } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';
import type { LiveCompetition } from '@/lib/live-competitions';
import type { Problem } from '@/lib/types';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/components/problem-preview-image', () => ({ ProblemPreviewImage: () => null }));
vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ liveCompetitions: rounds, serverNow: now }),
}));

import { CompetitionModeBanner } from '@/components/competition-mode-banner';
import { HeroSection } from '@/components/hero-section';
import { HomeArticlesSection } from '@/components/home-articles-section';
import { HomeCompetitionsSection } from '@/components/home-competitions-section';
import { HomeProblemsSection } from '@/components/home-problems-section';
import { HomeTodayPanel } from '@/components/home-today-panel';
import { LiveCompetitionNotice } from '@/components/live/live-competition-notice';
import { LiveCompetitionsBand } from '@/components/live/live-competitions-band';

const now = '2026-12-15T10:00:00.000Z';
const round = {
    id: 38,
    name: 'Winter-Warmup (second round)',
    description: 'How cold is the fridge?',
    startTime: '2026-12-14T10:00:00Z',
    endTime: '2099-12-21T10:00:00Z',
    joined: false,
};
const rounds: LiveCompetition[] = [round, { ...round, id: 39, name: 'Arena (first day)' }];
const problem = (id: number, title: string) =>
    ({
        id,
        title,
        shortDescription: '',
        difficulty: 'EASY',
        lastAttemptedScore: 40,
    }) as unknown as Problem;
const article = (id: number, title: string, excerpt: string) => ({
    id,
    slug: `article-${id}`,
    language: 'en' as const,
    title,
    excerpt,
    kind: 'GENERAL' as const,
    publicationStatus: 'PUBLISHED' as const,
    publishedAt: null,
    updatedAt: now,
    authors: [],
    problem: null,
});
const words = {
    title: 'العنوان',
    subtitle: 'الوصف',
    description: 'الوصف',
    viewAllLabel: 'الكل',
    unavailable: false,
    errorMessage: '',
};

const sections: Array<[string, () => ReactElement | Promise<ReactElement>, string[]]> = [
    [
        'the notice of the rounds that run, on every page',
        () => (
            <LiveCompetitionNotice
                labels={{
                    region: 'مباشر',
                    badge: 'مباشر',
                    ends: 'تنتهي',
                    join: 'انضم',
                    continue: 'متابعة',
                    viewAll: 'الكل',
                    close: 'إغلاق',
                }}
                initialDismissedIds={[]}
            />
        ),
        // "2+" is no number of other rounds.
        [round.name, '+1'],
    ],
    [
        'the rounds that run',
        () => (
            <LiveCompetitionsBand
                competitions={rounds.slice(0, 1)}
                serverNow={now}
                labels={{
                    title: 'تجري الآن',
                    subtitle: 'مفتوحة الآن.',
                    badge: 'مباشر',
                    ends: 'تنتهي',
                    join: 'انضم',
                    continue: 'متابعة',
                    joined: 'منضم',
                    viewAll: 'الكل',
                }}
            />
        ),
        [round.name, round.description],
    ],
    [
        'the round of the national contest',
        () => <CompetitionModeBanner competition={round} serverNow={now} />,
        [round.name, round.description],
    ],
    [
        'the latest rounds',
        () => (
            <HomeCompetitionsSection
                {...words}
                locale="ar"
                competitions={[{ ...round, status: 'ongoing', statusLabel: 'جارية' }]}
                joinedLabel="منضم"
                emptyMessage=""
            />
        ),
        [round.name, round.description],
    ],
    [
        'the latest articles',
        () => (
            <HomeArticlesSection
                {...words}
                locale="ar"
                articles={[
                    article(1, 'What is a feature?', 'Start here (really).'),
                    article(2, 'Why trees?', ''),
                ]}
                eyebrow=""
                readLabel="اقرأ"
                authorsLabel="بقلم"
                authorFallback="مساهم"
                editorialLabel="شرح"
                generalLabel="مقال"
                emptyTitle=""
                emptyDescription=""
                unavailableTitle=""
                unavailableDescription=""
                contributeEyebrow=""
                contributeTitle=""
                contributeDescription=""
                writeLabel="اكتب"
                proposeLabel="اقترح"
                reviewNote=""
            />
        ),
        ['What is a feature?', 'Start here (really).', 'Why trees?'],
    ],
    [
        'the latest problems',
        () => (
            <HomeProblemsSection
                {...words}
                locale="ar"
                problems={['Iris (easy)', 'Will it rain?'].map((title, id) => ({
                    id,
                    title,
                    description: `About ${title}`,
                    difficulty: 'easy',
                    difficultyLabel: 'سهل',
                    author: 'Ana',
                    score: null,
                }))}
                authorLabel="المؤلف"
                scoreLabel="النتيجة"
                problemLabel="مسألة"
            />
        ),
        ['Iris (easy)', 'About Iris (easy)', 'Will it rain?'],
    ],
    [
        'the problem at the top',
        () => (
            <HeroSection
                ariaLabel="استعد"
                eyebrow="يناير"
                title="استعد"
                subtitle="مسائل حقيقية."
                primaryLabel="ابدأ"
                primaryHref="/problems"
                secondaryLabel={null}
                secondaryHref={null}
                locale="ar"
                totalProblems={125}
                totalCompetitions={25}
                problemsLabel="المسائل"
                competitionsLabel="المسابقات"
                spotlight={{
                    href: '/problems/3',
                    problemId: 3,
                    overline: 'مسألة',
                    title: 'Iris (easy)',
                    description: 'Which flower is it?',
                    status: 'سهل',
                    tone: 'easy',
                    metaLabel: 'المؤلف',
                    metaValue: 'Ana',
                }}
            />
        ),
        ['Iris (easy)', 'Which flower is it?'],
    ],
    [
        'the problems of today',
        () =>
            HomeTodayPanel({
                today: {
                    lastProblem: {
                        problem: problem(3, 'Iris (easy)'),
                        lastScore: 40,
                        lastStatus: 'EVALUATED',
                        lastSubmittedAt: now,
                    },
                    nextProblem: {
                        reason: 'RECOMMENDED',
                        problem: problem(4, 'Will it rain?'),
                        pathModuleSlug: null,
                        pathModuleTitle: null,
                        pathModuleTitleEn: null,
                    },
                    path: null,
                    streak: {
                        current: 0,
                        longest: 0,
                        activeToday: false,
                        atRisk: false,
                        lastActivityDate: null,
                    },
                } as Parameters<typeof HomeTodayPanel>[0]['today'],
                locale: 'ar',
                firstProblemHref: '/problems/1',
            }),
        ['Iris (easy)', 'Will it rain?'],
    ],
];

describe('texts still in English on the Arabic home page', () => {
    afterEach(cleanup);

    it.each(sections)('run from left to right: %s', async (_, draw, texts) => {
        renderOnArabicPage(await draw());
        for (const text of texts) expect(directionOf(text), text).toBe('ltr');
    });

    it('are set apart in the Arabic sentences about the ONIA path', async () => {
        renderOnArabicPage(
            await HomeTodayPanel({
                today: {
                    lastProblem: null,
                    nextProblem: null,
                    path: {
                        enrollment: { startWeek: 1, startedAt: now, currentWeek: 1 },
                        totalWeeks: 4,
                        scheduled: {
                            position: 1,
                            title: 'Primele modele',
                            titleEn: 'First models (week 1)',
                        },
                        next: { title: 'Va ploua?', titleEn: 'Will it rain?' },
                    },
                    streak: {
                        current: 0,
                        longest: 0,
                        activeToday: false,
                        atRisk: false,
                        lastActivityDate: null,
                    },
                } as unknown as Parameters<typeof HomeTodayPanel>[0]['today'],
                locale: 'ar',
                firstProblemHref: '/problems/1',
            }),
        );
        // "Module 1: First models", and "Next step: Will it rain?".
        expect(document.body.textContent).toContain(setApart('First models (week 1)'));
        expect(document.body.textContent).toContain(setApart('Will it rain?'));
    });

    it('leave the Arabic ones alone, also after a Latin name', () => {
        const name = 'ONIA: جولة الشتاء الثانية';
        renderOnArabicPage(
            <HomeCompetitionsSection
                {...words}
                locale="ar"
                competitions={[{ ...round, name, status: 'ongoing', statusLabel: 'جارية' }]}
                joinedLabel="منضم"
                emptyMessage=""
            />,
        );
        expect(directionOf(name)).toBe('rtl');
        expect(directionOf(round.description)).toBe('ltr');
    });
});
