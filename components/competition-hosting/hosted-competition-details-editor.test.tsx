import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { HostedCompetition } from '@/lib/competition-hosting';

const mocks = vi.hoisted(() => ({
    save: vi.fn(),
    preview: vi.fn(),
    refresh: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    saveHostedCompetition: mocks.save,
    previewCompetitionHostingMarkdown: mocks.preview,
}));

import { HostedCompetitionDetailsEditor } from '@/components/competition-hosting/hosted-competition-details-editor';
import { CompetitionHostingApiError } from '@/lib/competition-hosting';

const competition: HostedCompetition = {
    id: 42,
    name: 'Cupa de toamnă',
    shortDescription: 'O rundă de trei ore pentru cercul de informatică.',
    description: '# Despre rundă',
    rules: 'Lucrezi singur.',
    startTime: '2027-01-10T09:00:00Z',
    endTime: '2027-01-10T12:00:00Z',
    competitionType: 'CLASSIC',
    access: 'PRIVATE',
    lifecycle: 'UPCOMING',
    allowPublicQuestions: false,
    commentsEnabled: true,
    selectionLimit: 2,
    participantCount: 0,
    pendingInvitationCount: 0,
    problemCount: 1,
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
    version: 7,
    createdAt: null,
    updatedAt: null,
};

function renderEditor(initial: HostedCompetition = competition) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <HostedCompetitionDetailsEditor initialCompetition={initial} />
        </NextIntlClientProvider>,
    );
}

describe('HostedCompetitionDetailsEditor (R-10)', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
    });

    it('explains why a round with library problems cannot be made public', async () => {
        mocks.save.mockRejectedValue(
            new CompetitionHostingApiError(
                409,
                'This competition has imported library problems',
                'COMPETITION_HAS_LIBRARY_IMPORTS',
            ),
        );
        renderEditor();

        await userEvent.selectOptions(screen.getByLabelText('Acces'), 'PUBLIC');
        await userEvent.click(screen.getByRole('button', { name: 'Salvează modificările' }));

        expect(mocks.save).toHaveBeenCalledWith(
            42,
            expect.objectContaining({ access: 'PUBLIC', version: 7 }),
        );
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(
            'Runda are probleme importate din bibliotecă, iar o astfel de rundă trebuie să rămână privată.',
        );
        expect(alert).toHaveTextContent('poți scoate problemele importate din pagina Probleme');
        // It is not the "this page is out of date" conflict.
        expect(alert).not.toHaveTextContent('Această pagină nu mai este actuală');
        expect(mocks.toastSuccess).not.toHaveBeenCalled();
    });

    it('still reports a stale page for any other conflict', async () => {
        mocks.save.mockRejectedValue(
            new CompetitionHostingApiError(409, 'This resource changed. Refresh and try again.'),
        );
        renderEditor();

        await userEvent.click(screen.getByRole('button', { name: 'Salvează modificările' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Această pagină nu mai este actuală. Reîncarc-o înainte de o nouă modificare.',
        );
    });

    it('previews the description and the rules as participants will see them', async () => {
        mocks.preview.mockResolvedValue('<h1>Despre rundă</h1>');
        renderEditor();

        expect(screen.getAllByRole('tab', { name: 'Scrie' })).toHaveLength(2);
        const previews = screen.getAllByRole('tab', { name: 'Previzualizează' });
        expect(previews).toHaveLength(2);
        expect(
            screen.getByRole('tablist', { name: 'Descriere completă: scriere și previzualizare' }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('tablist', { name: 'Regulament: scriere și previzualizare' }),
        ).toBeInTheDocument();

        await userEvent.click(previews[0]);

        expect(mocks.preview).toHaveBeenCalledWith('# Despre rundă');
        expect(
            await screen.findByRole('heading', { level: 2, name: 'Despre rundă' }),
        ).toBeVisible();
    });

    it('saves what was written in the Markdown fields', async () => {
        mocks.save.mockResolvedValue({ ...competition, version: 8 });
        renderEditor();

        await userEvent.type(screen.getByLabelText('Regulament'), ' Fără internet.');
        await userEvent.click(screen.getByRole('button', { name: 'Salvează modificările' }));

        await waitFor(() =>
            expect(mocks.save).toHaveBeenCalledWith(
                42,
                expect.objectContaining({ rules: 'Lucrezi singur. Fără internet.' }),
            ),
        );
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Competiția a fost actualizată');
    });
});
