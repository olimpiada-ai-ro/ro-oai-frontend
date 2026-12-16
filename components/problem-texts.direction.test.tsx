import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage, setApart } from '@/components/__fixtures__/arabic-page';
import type { ProblemFilters } from '@/hooks/use-problem-filters';
import type { NextProblem } from '@/lib/problem-guidance';
import type { ProblemSetDetail } from '@/lib/problem-sets';
import type { Problem } from '@/lib/types';

const set = {
    id: 1,
    slug: 'first-ten',
    title: 'Primele 10 (ușoare)',
    titleEn: 'The first 10 (easy)',
    description: 'De unde începi?',
    descriptionEn: 'Where do you start?',
    progress: { solved: 0, improvable: 0, attempted: 0, total: 10 },
    visibility: 'PUBLIC',
    problems: [],
} as unknown as ProblemSetDetail;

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
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null }) }));
vi.mock('@/hooks/use-locale', () => ({ useLocale: () => ({ locale: 'ar' }) }));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackLeaderboard: vi.fn() }),
}));
vi.mock('@/components/submission-notification-provider', () => ({
    useSubmissionNotifications: () => ({ notifications: [] }),
}));
vi.mock('@/lib/problem-guidance', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/problem-guidance')>()),
    fetchNextProblem: async (): Promise<NextProblem> => ({
        reason: 'PATH',
        problem: { id: 4, title: 'Will it rain?', difficulty: 'EASY', skillTags: [] } as never,
        pathModuleSlug: 'first-models',
        pathModuleTitle: 'Primele modele (săptămâna 1)',
        pathModuleTitleEn: 'First models (week 1)',
    }),
}));

import { ActiveFilters } from '@/components/active-filters';
import { DisqualificationBanner } from '@/components/disqualification-banner';
import { DisqualificationModal } from '@/components/disqualification-modal';
import { LeaderboardView } from '@/components/leaderboard-view';
import { NextProblemCard } from '@/components/next-problem-card';
import { ProblemFilterPanel } from '@/components/problem-filter-panel';
import { ProblemSetCard } from '@/components/problem-set-card';
import { ProblemStarterRow } from '@/components/problem-starter-row';
import { SubmissionNotificationToast } from '@/components/submission-notification-toast';

const filters: ProblemFilters = {
    search: 'Will it rain?',
    difficulty: [],
    categoryIds: [1],
    competitionIds: [38],
    sources: [],
    tags: [],
    status: null,
};
const categories = [{ id: 1, name: 'Forests (random)', description: null, problemCount: 1 }];
const competitions = [{ id: 38, name: 'Winter-Warmup (second round)', problemCount: 1 }];

describe('texts about problems that are in English on the Arabic site', () => {
    afterEach(cleanup);

    it('run from left to right on the card of a problem set', async () => {
        renderOnArabicPage(await ProblemSetCard({ set, locale: 'ar', signedIn: false }));
        expect(directionOf('The first 10 (easy)')).toBe('ltr');
        expect(directionOf('Where do you start?')).toBe('ltr');
    });

    it('run from left to right among the first problems', async () => {
        renderOnArabicPage(
            await ProblemStarterRow({
                locale: 'ar',
                problems: [
                    { id: 3, title: 'Iris (easy)', shortDescription: 'Which flower is it?' },
                ] as Problem[],
            }),
        );
        expect(directionOf('Iris (easy)')).toBe('ltr');
        expect(directionOf('Which flower is it?')).toBe('ltr');
    });

    it('run from left to right on the marks of the filters that are on', () => {
        renderOnArabicPage(
            <ActiveFilters
                filters={filters}
                categories={categories}
                competitions={competitions}
                onRemoveFilter={() => {}}
                onClearAll={() => {}}
            />,
        );
        for (const text of ['Will it rain?', 'Forests (random)', 'Winter-Warmup (second round)']) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right in the list of rounds to filter by', () => {
        renderOnArabicPage(
            <ProblemFilterPanel
                filters={{ ...filters, search: '' }}
                categories={categories}
                competitions={competitions}
                difficultyCounts={{ Easy: 1, Medium: 0, Hard: 0 }}
                categoryCounts={{ 1: 1 }}
                competitionCounts={{ 38: 1 }}
                onSearchChange={() => {}}
                onDifficultyToggle={() => {}}
                onCategoryToggle={() => {}}
                onCompetitionToggle={() => {}}
                onSourceToggle={() => {}}
                onTagToggle={() => {}}
                onStatusChange={() => {}}
                onClearAll={() => {}}
            />,
        );
        expect(directionOf('Winter-Warmup (second round)')).toBe('ltr');
        expect(directionOf('Forests (random)')).toBe('ltr');
    });

    it('run from left to right as the reason of a disqualification', () => {
        renderOnArabicPage(
            <DisqualificationBanner reason="Two accounts, one person." disqualifiedAt={null} />,
        );
        expect(directionOf('Two accounts, one person.')).toBe('ltr');
    });

    it('run from left to right in the window that tells of a disqualification', () => {
        renderOnArabicPage(
            <DisqualificationModal
                open
                competitionName="Winter-Warmup (second round)"
                reason="Two accounts, one person."
                timestamp="2026-12-14T10:00:00Z"
                onAcknowledge={() => {}}
            />,
        );
        expect(directionOf('Winter-Warmup (second round)')).toBe('ltr');
        expect(directionOf('Two accounts, one person.')).toBe('ltr');
    });

    it('run in their own direction as the name of the metric of a leaderboard', () => {
        renderOnArabicPage(
            <LeaderboardView
                leaderboard={[
                    {
                        rank: 1,
                        userId: 'user-1',
                        username: 'ana_',
                        totalScore: 90,
                        solvedCount: 1,
                        averageScore: 90,
                    },
                ]}
                showMetric
                metricName="F1 (macro)"
            />,
        );
        expect(directionOf('F1 (macro)')).toBe('auto');
    });

    it('are set apart in the Arabic sentences about the next problem', async () => {
        renderOnArabicPage(<NextProblemCard problemId={3} initiallySolved />);
        expect((await screen.findByRole('heading')).textContent).toContain(
            setApart('Will it rain?'),
        );
        // Why this one: it belongs to a module of the path.
        expect(document.body.textContent).toContain(setApart('First models (week 1)'));
    });

    it('run from left to right in the notice of a result', () => {
        renderOnArabicPage(
            <SubmissionNotificationToast
                id={1}
                submissionId={17}
                problemId={3}
                problemTitle="Iris (easy)"
                status="EVALUATED"
                submission={{
                    id: 17,
                    problemId: 3,
                    problemTitle: 'Iris (easy)',
                    submittedAt: new Date('2026-12-15T10:00:00Z'),
                    status: 'EVALUATED',
                    score: 40,
                    finalScore: 40,
                    metric: -0.25,
                    finalMetric: -0.5,
                    evaluationMessage: 'Some rows are missing!',
                    signedFileUrl: '',
                    signedSourceFileUrl: null,
                    stdout: null,
                    stderr: null,
                    subtasks: null,
                    subtasksNames: null,
                }}
                onDismiss={() => {}}
                onViewDetails={() => {}}
                autoDismissDuration={60_000}
            />,
        );
        expect(directionOf('Iris (easy)')).toBe('ltr');
        expect(directionOf('Some rows are missing!')).toBe('ltr');
        // Numbers: "0.25-" is none.
        expect(directionOf('-0.25')).toBe('auto');
        expect(directionOf('-0.5')).toBe('auto');
    });
});
