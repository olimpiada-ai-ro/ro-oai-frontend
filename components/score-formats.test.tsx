import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import de from '@/locales/de.json';
import en from '@/locales/en.json';
import ro from '@/locales/ro.json';
import type { PathModuleDetail } from '@/lib/onia-path';
import type { CompetitionUserResponse, Problem, Submission } from '@/lib/types';

/*
 * A score has the decimal separator of the page's language: 92,50 in Romanian, as on the
 * leaderboards, and 92.50 in English. Metrics keep the point in every language, as problem
 * statements and Python write them. The problem page has its own test, in
 * problem-details.submissions.test.tsx.
 */

const mocks = vi.hoisted(() => ({
    locale: 'ro',
    getMyAppeals: vi.fn(),
    refreshCompetitionProblems: vi.fn(),
    getProblem: vi.fn(),
    getSubmissions: vi.fn(),
    fetchPathModule: vi.fn(),
    trackers: { trackLeaderboard: vi.fn() },
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('next-auth/react', () => ({
    useSession: () => ({ data: { id: 'ana' }, status: 'authenticated' }),
}));
vi.mock('next-auth/next', () => ({ getServerSession: async () => ({ user: { id: 'ana' } }) }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('next-intl/server', () => ({
    getTranslations: async (namespace: string) =>
        createTranslator({
            locale: mocks.locale,
            messages: pages[mocks.locale as Page],
            namespace: namespace as never,
        }),
}));
vi.mock('@/lib/i18n-server', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/i18n-server')>()),
    getServerLocale: async () => mocks.locale,
}));
vi.mock('@/lib/seo/page-metadata', () => ({ generatePathModuleMetadata: vi.fn() }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/api')>()),
    getMyAppeals: mocks.getMyAppeals,
    refreshCompetitionProblems: mocks.refreshCompetitionProblems,
    getProblem: mocks.getProblem,
    getSubmissions: mocks.getSubmissions,
}));
vi.mock('@/lib/onia-path', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/onia-path')>()),
    fetchPathModule: mocks.fetchPathModule,
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({ useGTMTracker: () => mocks.trackers }));

import PathModulePage from '@/app/[locale]/roadmap/modules/[slug]/page';
import { AppealSection } from '@/components/appeal-section';
import { LeaderboardView } from '@/components/leaderboard-view';
import { ProblemList } from '@/components/problem-list';
import { SelectedSubmissionsModal } from '@/components/selected-submissions-modal';
import { SubmissionDetails } from '@/components/submission-details';
import { SubmissionNotificationToast } from '@/components/submission-notification-toast';

const pages = { ro, en, de };
type Page = keyof typeof pages;
/** 92.5 as a table has it, and as a line or a sentence has it. */
const formats: [Page, inTables: string, inSentences: string][] = [
    ['ro', '92,50', '92,5'],
    ['en', '92.50', '92.5'],
    ['de', '92,50', '92,5'],
];

function renderOn(page: Page, element: React.ReactElement) {
    return render(
        <NextIntlClientProvider locale={page} messages={pages[page]} timeZone="Europe/Bucharest">
            {element}
        </NextIntlClientProvider>,
    );
}

const problem = {
    id: 3,
    title: 'Iris',
    shortDescription: 'Trei specii de flori.',
    longDescription: '<p>Enunț</p>',
    difficulty: 'Easy',
    author: 'Comisia ONIA',
    lastAttemptedScore: 92.5,
    partialTopScore: 0,
    datasetUrl: '',
    evaluationType: 'CSV',
    subtasks: null,
    selectionLimit: 1,
    selectedSubmissionIds: [41],
    isInOngoingCompetition: false,
    metricPreference: 'BIGGER_IS_BETTER',
} as Problem;

const submission = {
    id: 41,
    submittedAt: new Date('2026-12-04T10:15:30Z'),
    score: 92.5,
    finalScore: 90.25,
    metric: 0.9312,
    finalMetric: 0.9087,
    status: 'EVALUATED',
    evaluationMessage: '',
    signedFileUrl: '',
    signedSourceFileUrl: null,
    problemId: 3,
    problemTitle: 'Iris',
    stdout: null,
    stderr: null,
    subtasks: [
        { score: 45.5, finalScore: 40.25, metric: 0.8123, finalMetric: 0.7 },
        { score: 47, finalScore: null, metric: 0.9, finalMetric: null },
    ],
    subtasksNames: [
        { subtaskName: 'Subtask 1', metricName: 'F1' },
        { subtaskName: 'Subtask 2', metricName: 'AUC' },
    ],
} as unknown as Submission;

const round = {
    id: 17,
    joined: true,
    appealDeadline: '2099-12-31T22:00:00Z',
    problems: [problem],
} as unknown as CompetitionUserResponse;

/** What stands beside a label: the value of a term, or the rest of its line. */
const beside = (label: HTMLElement) => label.nextElementSibling as HTMLElement;

describe("scores have the decimal separator of the page's language", () => {
    beforeEach(() => {
        mocks.getMyAppeals.mockReset().mockResolvedValue([]);
        mocks.refreshCompetitionProblems.mockReset().mockResolvedValue({ problems: [problem] });
        mocks.getProblem.mockReset().mockResolvedValue(problem);
        mocks.getSubmissions.mockReset().mockResolvedValue({
            content: [submission],
            page: { number: 0, size: 100, totalElements: 1, totalPages: 1 },
        });
    });

    describe.each(['cards', 'ledger'] as const)('in the list of problems, as %s', (variant) => {
        it.each(formats)('%s', (page, inTables, inSentences) => {
            renderOn(page, <ProblemList problems={[problem]} variant={variant} />);
            const score = screen.getByText(inTables);
            expect(score).toHaveAccessibleName(
                pages[page].accessibility.bestScoreLabel.replace('{score}', inSentences),
            );
        });
    });

    it.each(formats)('in the details of a submission: %s', async (page, inTables) => {
        const t = pages[page].submissionDetails;
        const comma = (text: string) => (page === 'en' ? text : text.replace('.', ','));
        renderOn(page, <SubmissionDetails submission={submission} onClose={vi.fn()} />);
        expect(beside(screen.getByText(t.score))).toHaveTextContent(inTables);
        expect(beside(screen.getByText(t.finalScore))).toHaveTextContent(comma('90.25'));
        expect(beside(screen.getByText(t.metric))).toHaveTextContent('0.9312');
        expect(beside(screen.getByText(t.finalMetric))).toHaveTextContent('0.9087');

        await userEvent.click(screen.getByRole('tab', { name: t.subtasks }));
        const { na } = pages[page].common;
        const rows = within(await screen.findByRole('table'))
            .getAllByRole('row')
            .slice(1);
        const cells = rows.map((row) =>
            within(row)
                .getAllByRole('cell')
                .map((cell) => cell.textContent),
        );
        expect(cells).toEqual([
            ['Subtask 1', 'F1', '0.8123', '0.7', comma('45.50'), comma('40.25')],
            ['Subtask 2', 'AUC', '0.9', na, comma('47.00'), na],
        ]);
    });

    it.each(formats)('in the notice that a submission was evaluated: %s', (page, _, short) => {
        const t = pages[page].submissionDetails;
        renderOn(
            page,
            <SubmissionNotificationToast
                id={1}
                submissionId={41}
                problemId={3}
                problemTitle="Iris"
                status="EVALUATED"
                submission={submission}
                onDismiss={vi.fn()}
                onViewDetails={vi.fn()}
            />,
        );
        expect(beside(screen.getByText(t.score))).toHaveTextContent(short);
        expect(beside(screen.getByText(t.finalScore))).toHaveTextContent(
            page === 'en' ? '90.25' : '90,25',
        );
        expect(beside(screen.getByText(t.metric))).toHaveTextContent('0.9312');
        expect(beside(screen.getByText(t.finalMetric))).toHaveTextContent('0.9087');
    });

    it.each(formats)('in an appeal: %s', async (page, _, short) => {
        renderOn(page, <AppealSection competition={round} />);
        await userEvent.click(
            await screen.findByRole('button', { name: pages[page].appeals.submitAppeal }),
        );
        expect(within(screen.getByRole('dialog')).getByText(`(${short}p)`)).toBeInTheDocument();
    });

    it.each(formats)('in the choice of final submissions: %s', async (page, _, short) => {
        const t = pages[page].submissionDetails;
        renderOn(
            page,
            <SelectedSubmissionsModal
                competitionId={17}
                competitionStartTime="2026-12-04T08:00:00Z"
                competitionEndTime="2026-12-04T12:00:00Z"
                forceOpen
            />,
        );
        const row = (await screen.findByText('#41')).parentElement as HTMLElement;
        expect(row).toHaveTextContent(`${t.score}: ${short}`);
        expect(row).toHaveTextContent(`${t.metric}: 0.9312`);
    });

    it.each(formats)('on the ONIA Path: %s', async (page, _, short) => {
        mocks.locale = page;
        mocks.fetchPathModule.mockResolvedValue({
            kind: 'found',
            module: {
                slug: 'arbori',
                position: 3,
                title: 'Arbori de decizie',
                titleEn: 'Decision trees',
                summary: null,
                summaryEn: null,
                weekFrom: 5,
                weekTo: 6,
                progress: { done: 0, total: 1 },
                status: 'IN_PROGRESS',
                current: true,
                scheduled: true,
                lessons: [],
                problems: [
                    { id: 1, title: null, titleEn: null, targetScore: 70, done: true, problem },
                ],
                readings: [],
                checkpoint: null,
                previousSlug: null,
                nextSlug: null,
                enrollment: null,
            } satisfies PathModuleDetail,
        });
        renderOn(page, await PathModulePage({ params: Promise.resolve({ slug: 'arbori' }) }));
        expect(
            screen.getByText(pages[page].path.module.best.replace('{score}', short), {
                exact: false,
            }),
        ).toBeInTheDocument();
    });

    it.each([
        ['ro', '10844,32'],
        ['en', '10844.32'],
        ['de', '10844,32'],
    ] as [Page, string][])('in what a screen reader says of a leader: %s', (page, points) => {
        const leaders = [1, 2, 3].map((rank) => ({
            rank,
            userId: `user-${rank}`,
            username: `user${rank}`,
            totalScore: rank === 1 ? 10844.32 : 900,
        }));
        renderOn(page, <LeaderboardView leaderboard={leaders} />);
        const name = pages[page].accessibility.rankLabel
            .replace('{rank}', '1')
            .replace('{username}', 'user1')
            .replace('{score}', points);
        expect(screen.getByRole('article', { name })).toBeInTheDocument();
    });
});
