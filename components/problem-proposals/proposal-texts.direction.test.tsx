import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import { DEFAULT_EVALUATOR_CONTRACT, type ProblemProposal } from '@/lib/problem-proposals';
import messages from '@/locales/ar.json';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('@/components/articles/article-rich-text-editor', () => ({
    ArticleRichTextEditor: () => null,
}));

import { EvaluatorGuide } from '@/components/problem-proposals/evaluator-guide';
import { ProblemProposalEditor } from '@/components/problem-proposals/problem-proposal-editor';
import { ProblemProposalsWorkspace } from '@/components/problem-proposals/problem-proposals-workspace';

const proposal: ProblemProposal = {
    id: 5,
    title: 'Will it rain?',
    shortDescription: 'Predict tomorrow (from today).',
    longDescription: 'Text.',
    difficulty: 'EASY',
    evaluationType: 'CSV',
    metricPreference: 'BIGGER_IS_BETTER',
    subtasks: [],
    categoryIds: [],
    authorFirstName: 'Ana',
    authorLastName: 'Popescu',
    revisionId: 1,
    status: 'CHANGES_REQUESTED',
    version: 1,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    importedProblemId: null,
    target: { scope: 'CATALOG', id: null, name: null },
    assets: [
        {
            id: 'asset-1',
            role: 'PUBLIC_DATASET',
            visibility: 'PUBLIC_AFTER_APPROVAL',
            status: 'CONFIRMED',
            fileName: '_train.csv',
            contentType: 'text/csv',
            sizeBytes: 2048,
            confirmedBytes: 2048,
            sha256: null,
            version: 1,
            uploadedAt: '2026-12-01T10:00:00Z',
            downloadUrl: null,
        },
    ],
    latestReview: {
        id: 1,
        status: 'CHANGES_REQUESTED',
        version: 1,
        submittedAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-02T10:00:00Z',
        reviewerMessage: 'Where is the data from?',
    },
    latestValidation: {
        id: 2,
        status: 'FAILED',
        proposalVersion: 1,
        revisionId: 1,
        assetDigest: null,
        queuedAt: null,
        startedAt: null,
        finishedAt: null,
        summary: 'One check of three failed.',
        stdout: null,
        stderr: null,
        checks: [{ code: 'GROUND_TRUTH', passed: false, message: 'Where is the "id" column?' }],
    },
    permissions: {
        canEdit: true,
        canSubmit: false,
        canCancelReview: false,
        canResubmit: true,
        canDeleteDraft: false,
        canDeleteAssets: true,
        canRunValidation: true,
    },
};

/** As the server words them. */
const contract = {
    ...DEFAULT_EVALUATOR_CONTRACT,
    functionSignature: 'Supported signatures: compute_scores(a, b).',
    returnDescription: 'Return exactly (partial_score, complete_score).',
    subtaskFunctionPattern: 'Subtask functions are named subtask1, subtask2, ...',
    routingFlag: 'Set SUBTASK_ID_ROUTING = False only if needed.',
};

describe('proposing a problem in English on the Arabic site', () => {
    afterEach(cleanup);

    it('lists the proposals from left to right', () => {
        renderOnArabicPage(
            <ProblemProposalsWorkspace
                locale="ar"
                proposalPage={{
                    content: [proposal],
                    page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
                }}
            />,
        );
        expect(directionOf('Will it rain?')).toBe('ltr');
        expect(directionOf('Predict tomorrow (from today).')).toBe('ltr');
    });

    it('shows what the evaluator is called with, and what a reviewer wrote, from left to right', async () => {
        const user = userEvent.setup();
        const { steps } = messages.problemProposals;
        renderOnArabicPage(
            <ProblemProposalEditor
                initialProposal={proposal}
                evaluatorContract={contract}
                recoveryScope="user-1"
                categories={[
                    { id: 1, name: 'Forests (random)', description: null, problemCount: 1 },
                ]}
            />,
        );
        // The title being written, at the top, and a category without a translation.
        expect(directionOf('Will it rain?')).toBe('ltr');
        expect(directionOf('Forests (random)')).toBe('ltr');

        await user.click(screen.getByRole('button', { name: new RegExp(steps.files.short) }));
        expect(directionOf('_train.csv')).toBe('auto');

        await user.click(screen.getByRole('button', { name: new RegExp(steps.evaluator.short) }));
        expect(directionOf(contract.functionSignature)).toBe('ltr');
        expect(directionOf('Where is the "id" column?')).toBe('ltr');
        expect(directionOf('One check of three failed.')).toBe('ltr');

        await user.click(screen.getByRole('button', { name: new RegExp(steps.review.short) }));
        expect(directionOf('Where is the data from?')).toBe('ltr');
    });

    it('explains the contract of the evaluator from left to right in the guide', () => {
        renderOnArabicPage(<EvaluatorGuide contract={contract} />);
        for (const text of [
            contract.functionSignature,
            contract.returnDescription,
            contract.subtaskFunctionPattern,
            contract.routingFlag,
        ]) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });
});
