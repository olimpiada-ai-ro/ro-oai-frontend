import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';

const api = vi.hoisted(() => ({ generateJoinLink: vi.fn(), revokeJoinLink: vi.fn() }));
vi.mock('@/lib/classes', () => api);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));

import { ClassJoinLinkPanel } from '@/components/classes/class-join-link-panel';

const LINK = 'https://platform.olimpiada-ai.ro/ro/classes/join#token=class_new';

function renderPanel(initialActive: boolean) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ClassJoinLinkPanel classId={12} initialActive={initialActive} />
        </NextIntlClientProvider>,
    );
}

describe('the teacher’s join link (T-16)', () => {
    beforeEach(() => {
        api.generateJoinLink.mockReset();
        api.revokeJoinLink.mockReset();
    });

    it('opens a first link at once and shows it for copying', async () => {
        api.generateJoinLink.mockResolvedValue({ url: LINK });
        renderPanel(false);

        expect(screen.getByText(/Clasa nu are un link deschis/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Generează un link' }));

        expect(api.generateJoinLink).toHaveBeenCalledWith(12);
        expect(await screen.findByLabelText('Linkul de înscriere')).toHaveValue(LINK);
        expect(screen.getByText(/Linkul se vede o singură dată/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Închide linkul' })).toBeInTheDocument();
    });

    it('asks before replacing a link, because the old one stops working', async () => {
        api.generateJoinLink.mockResolvedValue({ url: LINK });
        renderPanel(true);

        await userEvent.click(screen.getByRole('button', { name: 'Generează alt link' }));
        expect(api.generateJoinLink).not.toHaveBeenCalled();

        const dialog = await screen.findByRole('alertdialog');
        expect(dialog).toHaveTextContent('Linkul vechi nu va mai funcționa.');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Generează alt link' }));

        expect(api.generateJoinLink).toHaveBeenCalledWith(12);
        expect(await screen.findByLabelText('Linkul de înscriere')).toHaveValue(LINK);
    });

    it('closes the link after a confirmation', async () => {
        api.revokeJoinLink.mockResolvedValue(undefined);
        renderPanel(true);

        await userEvent.click(screen.getByRole('button', { name: 'Închide linkul' }));
        const dialog = await screen.findByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Închide linkul' }));

        expect(api.revokeJoinLink).toHaveBeenCalledWith(12);
        expect(await screen.findByText(/Clasa nu are un link deschis/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Închide linkul' })).not.toBeInTheDocument();
    });

    it('keeps the dialog open and says so when the request fails', async () => {
        api.revokeJoinLink.mockRejectedValue(new Error('offline'));
        renderPanel(true);

        await userEvent.click(screen.getByRole('button', { name: 'Închide linkul' }));
        const dialog = await screen.findByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Închide linkul' }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent('Operația nu a reușit.');
        expect(screen.getByText(/Clasa are un link de înscriere deschis/)).toBeInTheDocument();
    });
});
