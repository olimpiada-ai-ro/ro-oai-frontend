import { DirectionProvider } from '@radix-ui/react-direction';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { Page, Problem, Submission } from '@/lib/types';
import type { PendingSubmissions } from '@/lib/submission-queue';

const mocks = vi.hoisted(() => ({
    status: 'authenticated' as 'authenticated' | 'unauthenticated',
    tab: 'description',
    fetchApi: vi.fn(),
    getSubmissions: vi.fn(),
    fetchPendingSubmissions: vi.fn(),
    fetchSubmissionAllowance: vi.fn(),
    trackProblem: vi.fn(),
    notifications: [] as Submission[],
}));

// The three lazily loaded parts: only the reminder to choose submissions has a message.
vi.mock('next/dynamic', () => ({
    default: () =>
        function Lazy({ message }: { message?: string }) {
            return message ? <div role="alert">{message}</div> : null;
        },
}));
vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(`tab=${mocks.tab}`),
    usePathname: () => '/ro/problems/203',
    useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: mocks.status }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi, getSubmissions: mocks.getSubmissions }));
vi.mock('@/lib/submission-queue', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/submission-queue')>()),
    fetchPendingSubmissions: mocks.fetchPendingSubmissions,
    fetchSubmissionAllowance: mocks.fetchSubmissionAllowance,
}));
vi.mock('@/lib/keycloak-sign-in', () => ({ signInWithKeycloak: vi.fn() }));
vi.mock('@/lib/analytics', () => ({
    analytics: { trackEvent: vi.fn() },
    AnalyticsEvents: new Proxy({}, { get: (_target, name) => String(name) }),
}));
vi.mock('@/lib/funnel-events', () => ({ reportDatasetDownload: vi.fn() }));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProblem: mocks.trackProblem }),
}));
vi.mock('@/components/submission-notification-provider', () => ({
    useSubmissionNotifications: () => ({ notifications: mocks.notifications }),
}));
// The parts of the page this test is not about.
vi.mock('@/components/comments-section', () => ({ CommentsSection: () => null }));
vi.mock('@/components/leaderboard-view', () => ({ LeaderboardView: () => null }));
vi.mock('@/components/next-problem-card', () => ({ NextProblemCard: () => null }));
vi.mock('@/components/problem-colab-workspace-card', () => ({
    ProblemColabWorkspaceCard: () => null,
}));
vi.mock('@/components/problem-editorial-section', () => ({
    ProblemEditorialSection: () => null,
}));
vi.mock('@/components/problem-hints', () => ({ ProblemHintsSection: () => null }));
vi.mock('@/components/problem-preview-image', () => ({ ProblemPreviewImage: () => null }));
vi.mock('@/components/submission-details', () => ({ SubmissionDetails: () => null }));
vi.mock('@/components/submission-status', () => ({
    SubmissionStatus: () => <p>Trimitere primită</p>,
}));

import { ProblemDetails } from '@/components/problem-details';

function problem(overrides: Partial<Problem> = {}): Problem {
    return {
        id: 203,
        title: 'Roboți în labirint',
        shortDescription: 'Prezice drumul robotului.',
        longDescription: '<p>Enunțul problemei.</p>',
        difficulty: 'Medium',
        author: 'Comisia ONIA',
        lastAttemptedScore: null,
        partialTopScore: 0,
        datasetUrl: 'https://files.example.test/roboti.zip',
        evaluationType: 'ZIP',
        subtasks: null,
        selectionLimit: 2,
        competitionId: 17,
        competitionName: 'ONIA 2026, etapa națională',
        competitionType: 'CLASSIC',
        isInOngoingCompetition: true,
        competitionStartTime: '2026-12-04T08:00:00Z',
        competitionEndTime: '2099-12-04T12:00:00Z',
        maxSubmissionsPerCompetition: 10,
        submissionsUsed: 4,
        submissionsLeft: 6,
        submissionsCloseAt: '2099-12-04T11:55:00Z',
        selectedSubmissionIds: [],
        metricPreference: 'BIGGER_IS_BETTER',
        ...overrides,
    };
}

function submission(id: number, status: Submission['status']): Submission {
    return {
        id,
        submittedAt: new Date('2026-12-04T10:15:30Z'),
        score: status === 'EVALUATED' ? 80 : null,
        finalScore: null,
        metric: null,
        finalMetric: null,
        status,
        evaluationMessage: '',
        signedFileUrl: '',
        signedSourceFileUrl: null,
        problemId: 203,
        problemTitle: 'Roboți în labirint',
        stdout: null,
        stderr: null,
        subtasks: null,
        subtasksNames: null,
    };
}

/** The student's list: `total` submissions over time, most of them from before the round. */
function submissions(rows: Submission[], total: number): Page<Submission> {
    return {
        content: rows,
        page: { number: 0, size: 10, totalElements: total, totalPages: Math.ceil(total / 10) },
    };
}

function queue(
    waiting: Array<{ id: number; position: number | null; etaSeconds: number | null }>,
    waitingCount = 12,
): PendingSubmissions {
    return {
        submissions: waiting.map((entry) => ({
            ...entry,
            problemId: 203,
            problemTitle: 'Roboți în labirint',
            status: 'PROCESSING',
            submittedAt: '2026-12-04T10:15:30Z',
            queuedAt: '2026-12-04T10:15:30Z',
        })),
        queue: { waiting: waitingCount, etaSeconds: 140 },
    };
}

function renderPage(
    props: { problem: Problem; submissions: Page<Submission> | null },
    locale = 'ro',
) {
    return render(
        <NextIntlClientProvider locale={locale} messages={roMessages} timeZone="Europe/Bucharest">
            <ProblemDetails {...props} />
        </NextIntlClientProvider>,
    );
}

describe('submissions left and the evaluation queue on the problem page (R-09)', () => {
    beforeEach(() => {
        mocks.status = 'authenticated';
        mocks.tab = 'description';
        mocks.fetchApi.mockReset();
        mocks.getSubmissions.mockReset();
        mocks.fetchPendingSubmissions.mockReset();
        mocks.fetchSubmissionAllowance.mockReset();
        mocks.trackProblem.mockReset();
        mocks.notifications = [];
        mocks.fetchPendingSubmissions.mockResolvedValue(queue([], 0));
        mocks.fetchSubmissionAllowance.mockResolvedValue(null);
        window.localStorage.clear();
    });

    it('shows both admin test scores before the round without selection controls', async () => {
        mocks.tab = 'submissions';
        renderPage({
            problem: problem({
                testAccess: true,
                competitionStartTime: '2099-12-04T08:00:00Z',
                isInOngoingCompetition: false,
            }),
            submissions: submissions(
                [{ ...submission(41, 'EVALUATED'), adminTest: true, finalScore: 97.5 }],
                1,
            ),
        });

        const row = within((await screen.findByText('41')).closest('tr')!);
        expect(row.getByText('Test ADMIN')).toBeInTheDocument();
        expect(row.getByText('80,00')).toBeInTheDocument();
        expect(row.getByText('97,50')).toBeInTheDocument();
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(mocks.trackProblem).not.toHaveBeenCalled();
    });

    it('refreshes admin test results from personal history on a scoreless socket update', async () => {
        mocks.tab = 'submissions';
        mocks.fetchPendingSubmissions.mockResolvedValue(
            queue([{ id: 41, position: 1, etaSeconds: 30 }]),
        );
        mocks.notifications = [{ ...submission(41, 'EVALUATED'), adminTest: true, score: null }];
        mocks.getSubmissions.mockResolvedValue(
            submissions([{ ...submission(41, 'EVALUATED'), adminTest: true, finalScore: 97.5 }], 1),
        );
        renderPage({
            problem: problem({ testAccess: true }),
            submissions: submissions([{ ...submission(41, 'PROCESSING'), adminTest: true }], 1),
        });

        expect(await screen.findByText('97,50')).toBeInTheDocument();
        expect(screen.getByText('80,00')).toBeInTheDocument();
        expect(mocks.getSubmissions).toHaveBeenCalledWith(203, 0);
        expect(mocks.getSubmissions).toHaveBeenCalledTimes(1);
        expect(mocks.trackProblem).not.toHaveBeenCalled();
    });

    it('uploads an admin test without source, quotas, participation flags or tracking', async () => {
        const user = userEvent.setup();
        mocks.fetchApi.mockResolvedValue(
            Response.json({ ...submission(41, 'PROCESSING'), adminTest: true }),
        );
        mocks.getSubmissions.mockResolvedValue(submissions([], 0));
        renderPage({
            problem: problem({ testAccess: true, submissionsUsed: 3 }),
            submissions: submissions([], 0),
        });

        expect(await screen.findByText('Test ADMIN')).toBeInTheDocument();
        expect(screen.queryByText(/Trimiteri rămase/)).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        await user.upload(
            document.getElementById('dropzone-file') as HTMLInputElement,
            new File(['PK'], 'predictii.zip', { type: 'application/zip' }),
        );
        await user.click(
            await screen.findByRole('button', { name: /Trimite pentru evaluare|Trimite oricum/ }),
        );
        expect(await screen.findByText('Trimitere primită')).toBeInTheDocument();
        expect(mocks.fetchApi).toHaveBeenCalledWith(
            expect.stringMatching(/\/problems\/203\/submissions$/),
            { method: 'POST', body: expect.any(FormData) },
        );
        expect([...mocks.fetchApi.mock.calls[0][1].body.keys()]).toEqual(['file']);
        expect(mocks.fetchSubmissionAllowance).not.toHaveBeenCalled();
        expect(mocks.trackProblem).not.toHaveBeenCalled();
    });

    it('runs the title by all its words, whatever it begins with', async () => {
        render(
            <DirectionProvider dir="rtl">
                <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="UTC">
                    <ProblemDetails
                        problem={problem({ title: 'DialectRO: סיווג ניבים של השפה הרומנית' })}
                        submissions={null}
                    />
                </NextIntlClientProvider>
            </DirectionProvider>,
        );
        const title = await screen.findByText(/^DialectRO/);
        expect(title.closest('h1')).not.toBeNull();
        expect(title).toHaveAttribute('dir', 'rtl');

        // The round's name in the two sentences about it, and the names of the files chosen,
        // set apart from the words around them.
        const [start, end] = [0x2066, 0x2069].map((code) => String.fromCharCode(code));
        const apart = (text: string) => `${start}${text}${end}`;
        expect(document.body.textContent).toContain(`${apart('ONIA 2026, etapa națională')}`);
        expect(
            screen.getAllByText((text) => text.includes(apart('ONIA 2026, etapa națională'))),
        ).toHaveLength(2);
        const user = userEvent.setup();
        await user.upload(
            document.getElementById('dropzone-file') as HTMLInputElement,
            new File(['PK'], 'predictii (1).zip', { type: 'application/zip' }),
        );
        await user.upload(
            document.getElementById('source-file') as HTMLInputElement,
            new File(['print(1)'], 'solutie.py', { type: 'text/x-python' }),
        );
        expect(document.getElementById('submission-file-constraints')!.textContent).toContain(
            apart('predictii (1).zip'),
        );
        expect(document.getElementById('source-file-constraints')!.textContent).toContain(
            apart('solutie.py'),
        );
    });

    it("counts the submissions left from the round's own count", async () => {
        // Fourteen submissions on the problem over time, four of them in this round.
        renderPage({
            problem: problem(),
            submissions: submissions([submission(1, 'EVALUATED')], 14),
        });

        expect(await screen.findByText('Trimiteri rămase 6/10')).toBeInTheDocument();
        expect(screen.queryByText('Trimiteri rămase -4/10')).not.toBeInTheDocument();
    });

    it('falls back to the old count when the server sends no round count', async () => {
        renderPage({
            problem: problem({
                submissionsUsed: null,
                submissionsLeft: null,
                submissionsCloseAt: null,
            }),
            submissions: submissions([submission(1, 'EVALUATED')], 3),
        });

        expect(await screen.findByText('Trimiteri rămase 7/10')).toBeInTheDocument();
    });

    it("reminds the student to choose submissions by the round's count too", async () => {
        // The reminder comes at the first, every third and the last submission of the round.
        const { unmount } = renderPage({
            problem: problem({ submissionsUsed: 3, submissionsLeft: 7 }),
            submissions: submissions([submission(1, 'EVALUATED')], 14),
        });
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Nu uita să selectezi cele mai bune trimiteri',
        );
        unmount();

        // Three submissions on the problem, but two of them before the round started.
        renderPage({
            problem: problem({ submissionsUsed: 2, submissionsLeft: 8 }),
            submissions: submissions([submission(1, 'EVALUATED')], 3),
        });
        await screen.findByText('Trimiteri rămase 8/10');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it.each([1, 3, 10])(
        'skips the selection reminder after submission %i in a casual round',
        async (used) => {
            renderPage({
                problem: problem({
                    competitionType: 'CASUAL',
                    submissionsUsed: used,
                    submissionsLeft: 10 - used,
                }),
                submissions: submissions([submission(1, 'EVALUATED')], used),
            });

            await screen.findByText(`Trimiteri rămase ${10 - used}/10`);
            expect(screen.queryByText(roMessages.problems.competitionSubmissionAlert)).toBeNull();
        },
    );

    it('says when the round stops taking submissions', async () => {
        renderPage({ problem: problem(), submissions: submissions([], 0) });

        // The round closes on another day, so the date is shown with the hour.
        expect(await screen.findByRole('status')).toHaveTextContent(
            /Trimiterile se închid la 4 dec\b.*13:55, ora României\./,
        );
    });

    it('shows the wait of a new submission above the file picker', async () => {
        mocks.fetchPendingSubmissions.mockResolvedValue(queue([], 12));
        renderPage({
            problem: problem({ submissionsCloseAt: null }),
            submissions: submissions([], 0),
        });

        const notice = await screen.findByRole('status');
        expect(notice).toHaveTextContent('Coada de evaluare: aproximativ 2 minute');
        const picker = screen.getByLabelText(/Apasă pentru a încărca/, {
            selector: '#dropzone-file',
        });
        expect(
            notice.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('asks nothing about the queue for a visitor', async () => {
        mocks.status = 'unauthenticated';
        renderPage({
            problem: problem({
                isInOngoingCompetition: false,
                submissionsUsed: null,
                submissionsLeft: null,
                submissionsCloseAt: null,
            }),
            submissions: null,
        });

        await screen.findByText('Autentificare pentru încărcare');
        expect(mocks.fetchPendingSubmissions).not.toHaveBeenCalled();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('shows the place in the queue of a row that waits', async () => {
        mocks.tab = 'submissions';
        mocks.fetchPendingSubmissions.mockResolvedValue(
            queue([{ id: 31, position: 3, etaSeconds: 95 }]),
        );
        renderPage({
            problem: problem(),
            submissions: submissions(
                [submission(31, 'PROCESSING'), submission(30, 'EVALUATED')],
                2,
            ),
        });

        const row = (await screen.findByText('31')).closest('tr') as HTMLElement;
        expect(
            await within(row).findByText('Locul 3 în coadă · aproximativ 2 minute'),
        ).toBeInTheDocument();
        expect(within(row).queryByText('Se evaluează...')).not.toBeInTheDocument();
        // The queue is asked for the problem on screen: it may have an evaluator of its own.
        expect(mocks.fetchPendingSubmissions).toHaveBeenCalledWith(203);
    });

    it('marks what is out of view of the list, which comes after the page', async () => {
        const user = userEvent.setup();
        renderPage({
            problem: problem(),
            submissions: submissions([submission(30, 'EVALUATED')], 1),
        });
        expect(screen.queryByRole('table')).not.toBeInTheDocument();

        // The address follows the tab.
        mocks.tab = 'submissions';
        await user.click(await screen.findByRole('tab', { name: /Trimiteri/ }));
        // Nothing is laid out here, so nothing is out of view: the end has been reached.
        const table = await screen.findByRole('table');
        expect(table.closest('.table-scroll-container')).toHaveClass('scrolled-end');
    });

    it('shows the plain "Se evaluează..." for a stuck submission and leaves the list alone', async () => {
        mocks.tab = 'submissions';
        // Waiting for more than six hours: listed, but with no place and no wait.
        mocks.fetchPendingSubmissions.mockResolvedValue(
            queue([{ id: 31, position: null, etaSeconds: null }]),
        );
        renderPage({
            problem: problem(),
            submissions: submissions([submission(31, 'PROCESSING')], 1),
        });

        const row = (await screen.findByText('31')).closest('tr') as HTMLElement;
        // A new submission would still join the queue behind the others. Once this shows, the
        // queue's answer is on the page, and what it means for the row can be checked.
        await waitFor(() =>
            expect(screen.getByRole('status')).toHaveTextContent(
                'Coada de evaluare: aproximativ 2 minute',
            ),
        );
        expect(within(row).getByText('Se evaluează...')).toBeInTheDocument();
        expect(within(row).queryByText(/Locul/)).not.toBeInTheDocument();
        // It did not leave the queue, so there is nothing to read again.
        expect(mocks.getSubmissions).not.toHaveBeenCalled();
    });

    it('keeps "Se evaluează..." for a waiting row the queue does not list, and reloads the list', async () => {
        mocks.tab = 'submissions';
        let answerQueue: (value: PendingSubmissions) => void = () => {};
        mocks.fetchPendingSubmissions.mockReturnValueOnce(
            new Promise<PendingSubmissions>((resolve) => {
                answerQueue = resolve;
            }),
        );
        mocks.getSubmissions.mockResolvedValue(submissions([submission(31, 'EVALUATED')], 1));
        renderPage({
            problem: problem(),
            submissions: submissions([submission(31, 'PROCESSING')], 1),
        });

        const waitingRow = (await screen.findByText('31')).closest('tr') as HTMLElement;
        expect(within(waitingRow).getByText('Se evaluează...')).toBeInTheDocument();
        expect(mocks.getSubmissions).not.toHaveBeenCalled();

        // The submission was evaluated, but the websocket message never reached the page:
        // the queue no longer lists it.
        answerQueue(queue([], 0));

        await waitFor(() => expect(mocks.getSubmissions).toHaveBeenCalledWith(203, 0));
        await waitFor(() => expect(screen.queryByText('Se evaluează...')).not.toBeInTheDocument());
        const evaluatedRow = screen.getByText('31').closest('tr') as HTMLElement;
        expect(within(evaluatedRow).getByRole('button', { name: 'Detalii' })).toBeInTheDocument();
        expect(mocks.getSubmissions).toHaveBeenCalledTimes(1);
    });

    it('counts an upload at once and then takes the count the server keeps', async () => {
        const user = userEvent.setup();
        mocks.fetchApi.mockResolvedValue(
            Response.json({
                ...submission(41, 'PROCESSING'),
                submittedAt: '2026-12-04T10:20:00Z',
            }),
        );
        mocks.getSubmissions.mockResolvedValue(submissions([submission(41, 'PROCESSING')], 15));
        let answerCount: (value: unknown) => void = () => {};
        mocks.fetchSubmissionAllowance.mockReturnValue(
            new Promise((resolve) => {
                answerCount = resolve;
            }),
        );
        renderPage({
            problem: problem(),
            submissions: submissions([submission(1, 'EVALUATED')], 14),
        });
        await screen.findByText('Trimiteri rămase 6/10');

        await user.upload(
            document.getElementById('dropzone-file') as HTMLInputElement,
            new File(['PK'], 'predictii.zip', { type: 'application/zip' }),
        );
        await user.upload(
            document.getElementById('source-file') as HTMLInputElement,
            new File(['print(1)'], 'solutie.py', { type: 'text/x-python' }),
        );
        await user.click(
            await screen.findByRole('button', { name: /Trimite pentru evaluare|Trimite oricum/ }),
        );

        // One fewer right after the upload, before the server confirms it.
        expect(await screen.findByText('Trimiteri rămase 5/10')).toBeInTheDocument();
        expect(mocks.fetchSubmissionAllowance).toHaveBeenCalledWith(203);

        // Meanwhile a notebook sent one more: the server's count wins.
        answerCount({ used: 6, left: 4, closeAt: '2099-12-04T11:55:00Z' });
        expect(await screen.findByText('Trimiteri rămase 4/10')).toBeInTheDocument();
    });
});

describe('when a submission was sent, in the table of submissions', () => {
    beforeEach(() => {
        mocks.status = 'authenticated';
        mocks.tab = 'submissions';
        mocks.notifications = [];
        mocks.fetchPendingSubmissions.mockResolvedValue(queue([], 0));
    });

    /** The date and the time of the only submission, in the cell after its number. */
    async function sent(locale: string): Promise<HTMLElement[]> {
        renderPage(
            {
                problem: problem(),
                submissions: submissions(
                    [
                        {
                            ...submission(57, 'EVALUATED'),
                            submittedAt: new Date(2026, 11, 11, 17, 40),
                        },
                    ],
                    1,
                ),
            },
            locale,
        );
        const number = (await screen.findByText('57')).closest('td') as HTMLElement;
        return [...number.nextElementSibling!.querySelectorAll('span')];
    }

    it.each([
        ['ro', '11.12.2026', '17:40'],
        ['en', '12/11/26', '5:40 PM'],
        ['de', '11.12.26', '17:40'],
        ['ka', '11.12.26', '17:40'],
        ['ar', '11/12/2026', '5:40 م'],
    ])('is written the way %s readers write it', async (locale, date, time) => {
        const texts = (await sent(locale)).map((line) =>
            line.textContent!.replace(/\p{Cf}/gu, '').replace(/\s/gu, ' '),
        );
        expect(texts).toEqual([date, time]);
    });

    it('runs in its own direction, and a date with spaces stays on one line', async () => {
        const [date, time] = await sent('ar');
        expect(date).toHaveAttribute('dir', 'auto');
        expect(time).toHaveAttribute('dir', 'auto');
        expect(date).toHaveClass('whitespace-nowrap');
    });
});

describe('the scores on the problem page', () => {
    beforeEach(() => {
        mocks.status = 'authenticated';
        mocks.tab = 'submissions';
        mocks.notifications = [];
        mocks.fetchPendingSubmissions.mockResolvedValue(queue([], 0));
    });

    it.each([
        ['ro', '92,5%', '92,50', '7,05'],
        ['en', '92.5%', '92.50', '7.05'],
        ['de', '92,5%', '92,50', '7,05'],
    ])("have the decimal separator of the page's language: %s", async (locale, best, ...row) => {
        renderPage(
            {
                problem: problem({ lastAttemptedScore: 92.5 }),
                submissions: submissions(
                    [{ ...submission(57, 'EVALUATED'), score: 92.5, finalScore: 7.05 }],
                    1,
                ),
            },
            locale,
        );
        const cells = within((await screen.findByText('57')).closest('tr')!);
        for (const score of row) expect(cells.getByText(score)).toBeInTheDocument();
        expect(screen.getByText(best)).toBeInTheDocument();
    });
});
