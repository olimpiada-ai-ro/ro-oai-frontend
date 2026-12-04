import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { CompetitionHostingRequest } from '@/lib/competition-hosting';

const mocks = vi.hoisted(() => ({
    save: vi.fn(),
    create: vi.fn(),
    preview: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    saveCompetitionHostingRequest: mocks.save,
    createCompetitionHostingRequest: mocks.create,
    previewCompetitionHostingMarkdown: mocks.preview,
}));

import { HostingRequestEditor } from '@/components/competition-hosting/hosting-request-editor';

/** A draft as cloning leaves it: the texts and settings of the original, but no dates. */
function clonedDraft(
    overrides: Partial<CompetitionHostingRequest> = {},
): CompetitionHostingRequest {
    return {
        id: 58,
        name: 'Cupa de toamnă (copie)',
        shortDescription: 'O rundă de trei ore pentru cercul de informatică.',
        description: '# Despre rundă',
        rules: 'Lucrezi singur.',
        startTime: '',
        endTime: '',
        requestMode: 'COMPETITION_ONLY',
        competitionType: 'CLASSIC',
        access: 'PRIVATE',
        allowPublicQuestions: false,
        commentsEnabled: true,
        selectionLimit: 2,
        status: 'DRAFT',
        reviewerMessage: null,
        approvedCompetitionId: null,
        problemProposals: [],
        permissions: {
            canEdit: true,
            canSubmit: true,
            canResubmit: false,
            canCancelReview: false,
            canDeleteDraft: true,
            canAddProblems: true,
        },
        version: 0,
        createdAt: '2026-12-04T10:00:00Z',
        updatedAt: '2026-12-04T10:00:00Z',
        ...overrides,
    };
}

function renderEditor(request: CompetitionHostingRequest | null) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <HostingRequestEditor initialRequest={request} problems={[]} problemPage={1} />
        </NextIntlClientProvider>,
    );
}

describe('HostingRequestEditor (R-10)', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
    });

    it('opens a cloned draft with its texts and without dates', () => {
        renderEditor(clonedDraft());

        expect(screen.getByLabelText('Numele competiției')).toHaveValue('Cupa de toamnă (copie)');
        expect(screen.getByLabelText('Descriere completă')).toHaveValue('# Despre rundă');
        expect(screen.getByLabelText('Regulament')).toHaveValue('Lucrezi singur.');
        expect(screen.getByLabelText('Începe la')).toHaveValue('');
        expect(screen.getByLabelText('Se încheie la')).toHaveValue('');
        // Without a schedule the request is not ready for review.
        expect(screen.getByRole('button', { name: 'Trimite spre verificare' })).toBeDisabled();
    });

    it('asks for the dates before saving a draft that has none', async () => {
        renderEditor(clonedDraft());

        await userEvent.click(screen.getByRole('button', { name: 'Salvează ciorna' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Alege data și ora la care începe și se încheie competiția.',
        );
        // Nothing with an empty schedule is sent to the server.
        expect(mocks.save).not.toHaveBeenCalled();
    });

    it('saves the draft once the dates are chosen', async () => {
        mocks.save.mockImplementation(async (_id: number, input: Record<string, unknown>) =>
            clonedDraft({
                startTime: String(input.startTime),
                endTime: String(input.endTime),
                version: 1,
            }),
        );
        renderEditor(clonedDraft());

        fireEvent.change(screen.getByLabelText('Începe la'), {
            target: { value: '2027-01-10T11:00' },
        });
        fireEvent.change(screen.getByLabelText('Se încheie la'), {
            target: { value: '2027-01-10T14:00' },
        });
        await userEvent.click(screen.getByRole('button', { name: 'Salvează ciorna' }));

        await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
        const [id, input] = mocks.save.mock.calls[0];
        expect(id).toBe(58);
        expect(input).toMatchObject({ name: 'Cupa de toamnă (copie)', version: 0 });
        expect(Date.parse(input.startTime)).toBe(new Date('2027-01-10T11:00').getTime());
        expect(Date.parse(input.endTime)).toBe(new Date('2027-01-10T14:00').getTime());
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('offers to clone a request that exists, whatever its status', () => {
        renderEditor(
            clonedDraft({
                id: 11,
                name: 'Cupa de toamnă',
                status: 'REJECTED',
                startTime: '2026-10-10T09:00:00Z',
                endTime: '2026-10-10T12:00:00Z',
                permissions: {
                    canEdit: false,
                    canSubmit: false,
                    canResubmit: false,
                    canCancelReview: false,
                    canDeleteDraft: false,
                    canAddProblems: false,
                },
            }),
        );

        expect(screen.getByRole('button', { name: 'Clonează' })).toBeInTheDocument();
    });

    it('has nothing to clone before the request is created', () => {
        renderEditor(null);

        expect(screen.queryByRole('button', { name: 'Clonează' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Creează ciorna' })).toBeInTheDocument();
    });

    it('previews the description and the rules as participants will see them', async () => {
        mocks.preview.mockResolvedValue('<p>Lucrezi singur.</p>');
        renderEditor(clonedDraft());

        const previews = screen.getAllByRole('tab', { name: 'Previzualizează' });
        expect(previews).toHaveLength(2);
        await userEvent.click(previews[1]);

        expect(mocks.preview).toHaveBeenCalledWith('Lucrezi singur.');
        expect(await screen.findByText('Lucrezi singur.', { selector: 'p' })).toBeVisible();
    });
});
