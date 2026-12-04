import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({
    cloneRequest: vi.fn(),
    cloneCompetition: vi.fn(),
    push: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    cloneCompetitionHostingRequest: mocks.cloneRequest,
    cloneHostedCompetition: mocks.cloneCompetition,
}));

import { CloneCompetitionButton } from '@/components/competition-hosting/clone-competition-button';
import { CompetitionHostingApiError } from '@/lib/competition-hosting';

function renderButton(kind: 'request' | 'competition' = 'request') {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <CloneCompetitionButton source={{ kind, id: 11 }} name="Cupa de toamnă" />
        </NextIntlClientProvider>,
    );
}

async function openDialog() {
    await userEvent.click(screen.getByRole('button', { name: 'Clonează' }));
    return screen.findByRole('alertdialog', { name: 'Clonezi „Cupa de toamnă”?' });
}

describe('CloneCompetitionButton (R-10)', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
    });

    it('says what the copy takes and what it leaves before creating anything', async () => {
        renderButton();

        const dialog = await openDialog();

        expect(dialog).toHaveTextContent('Copia preia textele și setările.');
        expect(dialog).toHaveTextContent(
            'Nu preia datele de început și de sfârșit, problemele sau participanții.',
        );
        expect(dialog).toHaveTextContent('trece din nou prin verificare înainte de a fi găzduită');
        expect(mocks.cloneRequest).not.toHaveBeenCalled();
    });

    it('clones a hosting request and opens the new draft for editing', async () => {
        mocks.cloneRequest.mockResolvedValue({ id: 58 });
        renderButton('request');

        const dialog = await openDialog();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Clonează' }));

        expect(mocks.cloneRequest).toHaveBeenCalledWith(11);
        expect(mocks.cloneCompetition).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(mocks.push).toHaveBeenCalledWith('/my-competitions/requests/58'),
        );
        expect(mocks.toastSuccess).toHaveBeenCalledWith(
            'Copia a fost creată ca ciornă. Alege datele rundei.',
        );
    });

    it('clones a hosted competition into a draft request too', async () => {
        mocks.cloneCompetition.mockResolvedValue({ id: 59 });
        renderButton('competition');

        const dialog = await openDialog();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Clonează' }));

        expect(mocks.cloneCompetition).toHaveBeenCalledWith(11);
        expect(mocks.cloneRequest).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(mocks.push).toHaveBeenCalledWith('/my-competitions/requests/59'),
        );
    });

    it('creates nothing when the organizer changes their mind', async () => {
        renderButton();

        const dialog = await openDialog();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Renunță' }));

        await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
        expect(mocks.cloneRequest).not.toHaveBeenCalled();
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it('explains the limit on hosting requests', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.cloneRequest.mockRejectedValue(
            new CompetitionHostingApiError(
                429,
                'You can have at most 10 active competition hosting requests',
            ),
        );
        renderButton();

        const dialog = await openDialog();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Clonează' }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(
            'Ai atins limita de cereri de găzduire. Șterge o ciornă de care nu mai ai nevoie sau încearcă din nou mai târziu.',
        );
        expect(mocks.push).not.toHaveBeenCalled();
        // The organizer can try again from the same dialog.
        expect(within(dialog).getByRole('button', { name: 'Clonează' })).toBeEnabled();
        logged.mockRestore();
    });

    it('says when the copy could not be created', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.cloneRequest.mockRejectedValue(new CompetitionHostingApiError(409, 'Conflict'));
        renderButton();

        const dialog = await openDialog();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Clonează' }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(
            'Copia nu a putut fi creată. Încearcă din nou.',
        );
        logged.mockRestore();
    });
});
