import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type {
    CompetitionHostingRequest,
    CompetitionParticipantInvitation,
    HostedCompetition,
    HostedCompetitionParticipant,
} from '@/lib/competition-hosting';
import type { ProblemProposal } from '@/lib/problem-proposals';
import messages from '@/locales/ar.json';

const loaded = vi.hoisted(() => ({
    competition: null as unknown,
    proposals: [] as unknown[],
}));

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: unknown, page: unknown) => page }));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    getMyHostedCompetition: async () => loaded.competition,
    getHostedCompetitionProblemProposals: async () => loaded.proposals,
    getLibraryImports: async () => [],
    searchLibraryProblems: async () => ({
        content: [
            {
                id: 4,
                title: 'Will it rain?',
                difficulty: 'EASY',
                skillTags: [],
                evaluationType: 'CSV',
                imported: false,
            },
        ],
        page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    }),
    searchCompetitionInvitees: async () => [
        { userId: 'user-3', username: 'dan_', displayName: 'Dan Pop-Ionescu', avatar: null },
    ],
}));

import HostedCompetitionOverviewPage from '@/app/[locale]/my-competitions/[competitionId]/page';
import HostedCompetitionProblemsPage from '@/app/[locale]/my-competitions/[competitionId]/problems/page';
import { CompetitionInvitation } from '@/components/competition-hosting/competition-invitation';
import { HostedCompetitionShell } from '@/components/competition-hosting/hosted-competition-shell';
import { HostingRequestEditor } from '@/components/competition-hosting/hosting-request-editor';
import { LibraryImports } from '@/components/competition-hosting/library-imports';
import { MyCompetitionsHub } from '@/components/competition-hosting/my-competitions-hub';
import { ParticipantsManager } from '@/components/competition-hosting/participants-manager';

const shared = {
    description: '# Text',
    rules: 'Text.',
    startTime: '2026-12-14T10:00:00Z',
    endTime: '2026-12-21T10:00:00Z',
    competitionType: 'CLASSIC',
    access: 'PRIVATE',
    allowPublicQuestions: false,
    commentsEnabled: true,
    selectionLimit: 2,
    version: 0,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
} as const;

const competition: HostedCompetition = {
    ...shared,
    id: 58,
    name: 'Autumn cup (grade 9)',
    shortDescription: 'Ready for three hours?',
    lifecycle: 'UPCOMING',
    participantCount: 0,
    pendingInvitationCount: 0,
    problemCount: 0,
    problems: [],
    permissions: {
        approvedHosting: true,
        canEditContent: true,
        canEditSchedule: true,
        canSubmitProblems: true,
        canManageParticipants: true,
        canInviteParticipants: true,
        canImportLibraryProblems: true,
    },
};

const request: CompetitionHostingRequest = {
    ...shared,
    id: 7,
    name: 'Spring cup (grade 10)',
    shortDescription: 'Text.',
    requestMode: 'COMPETITION_ONLY',
    status: 'CHANGES_REQUESTED',
    reviewerMessage: 'Which grades is it for?',
    approvedCompetitionId: null,
    problemProposals: [{ id: 5, title: 'Will it rain?', status: 'DRAFT' } as ProblemProposal],
    permissions: {
        canEdit: true,
        canSubmit: true,
        canResubmit: false,
        canCancelReview: false,
        canDeleteDraft: true,
        canAddProblems: true,
    },
};

const pageOf = <Item,>(item: Item) => ({
    content: [item],
    page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
});

describe('what an organizer wrote in English on the Arabic site', () => {
    afterEach(cleanup);

    it('runs from left to right in the list of their rounds and requests', () => {
        renderOnArabicPage(
            <MyCompetitionsHub
                locale="ar"
                competitions={pageOf(competition)}
                requests={pageOf(request)}
            />,
        );
        for (const text of [
            'Autumn cup (grade 9)',
            'Ready for three hours?',
            'Spring cup (grade 10)',
        ]) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('runs from left to right as the title of their round', () => {
        renderOnArabicPage(
            <HostedCompetitionShell competition={competition}>{null}</HostedCompetitionShell>,
        );
        expect(directionOf('Autumn cup (grade 9)')).toBe('ltr');
    });

    it('is answered by a reviewer in the direction of the answer', () => {
        renderOnArabicPage(
            <HostingRequestEditor
                initialRequest={{ ...request, requestMode: 'WITH_PROBLEMS' }}
                problems={request.problemProposals}
                problemPage={1}
            />,
        );
        expect(directionOf('Which grades is it for?')).toBe('ltr');
        // The request's name as its title, and its problems.
        expect(directionOf('Spring cup (grade 10)')).toBe('ltr');
        expect(directionOf('Will it rain?')).toBe('ltr');
    });

    it('runs from left to right on the pages of their round', async () => {
        loaded.competition = competition;
        loaded.proposals = [
            { id: 5, title: 'Will it rain?', status: 'DRAFT', evaluationType: 'CSV' },
        ];
        const params = Promise.resolve({ locale: 'ar', competitionId: '58' });
        const { unmount } = renderOnArabicPage(await HostedCompetitionOverviewPage({ params }));
        expect(directionOf('Ready for three hours?')).toBe('ltr');
        unmount();

        renderOnArabicPage(
            await HostedCompetitionProblemsPage({ params, searchParams: Promise.resolve({}) }),
        );
        expect(directionOf('Will it rain?')).toBe('ltr');
    });

    it('runs from left to right in the library of problems', async () => {
        renderOnArabicPage(
            <LibraryImports
                competitionId={58}
                canImport
                initialImports={[
                    {
                        problemId: 9,
                        sourceProblemId: 3,
                        title: 'Iris (easy)',
                        importedAt: '2026-12-01T10:00:00Z',
                    },
                ]}
            />,
        );
        expect(directionOf('Iris (easy)')).toBe('ltr');
        await screen.findByText('Will it rain?');
        expect(directionOf('Will it rain?')).toBe('ltr');
    });

    it('sets apart the names of the people taking part, and of those invited', async () => {
        const user = userEvent.setup();
        const participant = {
            id: 1,
            username: 'ana_',
            displayName: 'Ana Pop-Ionescu',
            sharePersonalDataWithOrganizer: true,
            consentedAt: null,
            decisionUpdatedAt: null,
            consentNoticeVersion: null,
            email: null,
            firstName: null,
            lastName: null,
            grade: null,
            institution: 'Colegiul Național „Tudor Vianu”',
            avatar: null,
        } as HostedCompetitionParticipant;
        renderOnArabicPage(
            <ParticipantsManager
                competition={competition}
                participantPage={{
                    content: [participant],
                    page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
                }}
                invitationPage={{
                    content: [
                        {
                            id: 'invitation-1',
                            recipientType: 'PLATFORM_USER',
                            userId: 'user-2',
                            username: 'mara_',
                            displayName: 'Mara Pop-Ionescu',
                            email: null,
                            maskedEmail: null,
                            status: 'PENDING',
                            expiresAt: null,
                            createdAt: null,
                            lastSentAt: null,
                            deliveryStatus: null,
                            deliveryAttemptedAt: null,
                        } as CompetitionParticipantInvitation,
                    ],
                    page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
                }}
            />,
        );
        expect(directionOf('Ana Pop-Ionescu')).toBe('auto');
        expect(directionOf('@ana_')).toBe('auto');
        expect(directionOf('Colegiul Național „Tudor Vianu”')).toBe('auto');
        expect(directionOf('Mara Pop-Ionescu')).toBe('auto');
        expect(directionOf('@mara_')).toBe('auto');

        // Found by a search, then chosen.
        const { invite } = messages.competitionHosting.participants;
        await user.type(screen.getByLabelText(invite.searchLabel), 'dan');
        const found = await screen.findByRole('button', { name: /Dan Pop-Ionescu/ });
        expect(directionOf('Dan Pop-Ionescu')).toBe('auto');
        expect(directionOf('@dan_')).toBe('auto');
        await user.click(found);
        expect(directionOf('Dan Pop-Ionescu')).toBe('auto');
    });

    it('runs from left to right in an invitation to their round', () => {
        renderOnArabicPage(
            <CompetitionInvitation
                invitationHandle="handle"
                locale="ar"
                authenticated={false}
                invitation={{
                    valid: true,
                    thirdPartyHosted: false,
                    status: 'ACTIVE',
                    maskedEmail: 'a***_@example.test',
                    competition: { id: 58, name: 'Autumn cup (grade 9)' },
                    organizerName: 'Info Club (Cluj)',
                    expiresAt: null,
                    message: 'See you on Friday!',
                    consentNoticeVersion: null,
                }}
            />,
        );
        for (const text of ['Autumn cup (grade 9)', 'Info Club (Cluj)', 'See you on Friday!'])
            expect(directionOf(text), text).toBe('ltr');
        expect(directionOf('a***_@example.test')).toBe('auto');
    });
});
