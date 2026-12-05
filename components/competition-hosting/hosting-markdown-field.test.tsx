import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ preview: vi.fn() }));

vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    previewCompetitionHostingMarkdown: mocks.preview,
}));

import { HostingMarkdownField } from '@/components/competition-hosting/hosting-markdown-field';
import { CompetitionHostingApiError } from '@/lib/competition-hosting';

function Field({ initial = '', disabled = false }: { initial?: string; disabled?: boolean }) {
    const [value, setValue] = useState(initial);
    return (
        <HostingMarkdownField
            id="hosting-description"
            label="Descriere completă"
            value={value}
            onChange={setValue}
            disabled={disabled}
            maxLength={100000}
        />
    );
}

function renderField(props: { initial?: string; disabled?: boolean } = {}) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <Field {...props} />
        </NextIntlClientProvider>,
    );
}

const writeTab = () => screen.getByRole('tab', { name: 'Scrie' });
const previewTab = () => screen.getByRole('tab', { name: 'Previzualizează' });

describe('HostingMarkdownField (R-10)', () => {
    beforeEach(() => {
        mocks.preview.mockReset();
    });

    it('offers a write and a preview tab for the labelled text', () => {
        renderField({ initial: 'Regulament' });

        expect(
            screen.getByRole('tablist', { name: 'Descriere completă: scriere și previzualizare' }),
        ).toBeInTheDocument();
        expect(writeTab()).toHaveAttribute('aria-selected', 'true');
        expect(previewTab()).toHaveAttribute('aria-selected', 'false');
        // The field keeps its label, and the hint on Markdown describes it.
        const textarea = screen.getByLabelText('Descriere completă');
        expect(textarea).toHaveValue('Regulament');
        expect(textarea).toHaveAccessibleDescription(/Poți formata textul cu Markdown/);
        expect(mocks.preview).not.toHaveBeenCalled();
    });

    it('renders the preview the server returns, as participants will read it', async () => {
        mocks.preview.mockResolvedValue(
            '<h1>Despre rundă</h1><p>Scorul este $x^2$.</p><ul><li>Lucrezi singur</li></ul>',
        );
        renderField({ initial: '# Despre rundă' });

        await userEvent.click(previewTab());

        expect(mocks.preview).toHaveBeenCalledWith('# Despre rundă');
        const panel = screen.getByRole('tabpanel', { name: 'Previzualizează' });
        // The page's own title is the only h1, so the text's top headings go one level down.
        expect(
            await screen.findByRole('heading', { level: 2, name: 'Despre rundă' }),
        ).toBeVisible();
        expect(panel.querySelector('h1')).toBeNull();
        expect(panel.querySelector('.themed-html')).not.toBeNull();
        expect(panel.querySelector('.themed-html li')).toHaveTextContent('Lucrezi singur');
        // Formulas are drawn as on the competition page, once KaTeX has loaded.
        await waitFor(() => expect(panel.querySelector('.latex-formula')).not.toBeNull());
        expect(screen.getByLabelText('Descriere completă')).not.toBeVisible();
    });

    it('does not ask again for a text it already rendered', async () => {
        mocks.preview.mockResolvedValue('<p>Regulament</p>');
        renderField({ initial: 'Regulament' });

        await userEvent.click(previewTab());
        await screen.findByText('Regulament', { selector: 'p' });
        await userEvent.click(writeTab());
        await userEvent.click(previewTab());
        expect(mocks.preview).toHaveBeenCalledTimes(1);

        // A changed text is rendered again.
        await userEvent.click(writeTab());
        await userEvent.type(screen.getByLabelText('Descriere completă'), ' nou');
        mocks.preview.mockResolvedValue('<p>Regulament nou</p>');
        await userEvent.click(previewTab());
        expect(await screen.findByText('Regulament nou', { selector: 'p' })).toBeVisible();
        expect(mocks.preview).toHaveBeenCalledTimes(2);
        expect(mocks.preview).toHaveBeenLastCalledWith('Regulament nou');
    });

    it('says so while the preview is on its way', async () => {
        let answer: (html: string) => void = () => {};
        mocks.preview.mockReturnValue(
            new Promise<string>((resolve) => {
                answer = resolve;
            }),
        );
        renderField({ initial: 'Regulament' });

        await userEvent.click(previewTab());
        expect(screen.getByRole('status')).toHaveTextContent('Se generează previzualizarea…');

        answer('<p>Gata</p>');
        expect(await screen.findByText('Gata')).toBeVisible();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('explains the rate limit and lets the organizer try again', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.preview.mockRejectedValueOnce(
            new CompetitionHostingApiError(429, 'Markdown preview is limited'),
        );
        renderField({ initial: 'Regulament' });

        await userEvent.click(previewTab());

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Ai cerut prea multe previzualizări într-un timp scurt. Așteaptă un minut, apoi încearcă din nou.',
        );

        mocks.preview.mockResolvedValueOnce('<p>Regulament</p>');
        await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
        expect(await screen.findByText('Regulament', { selector: 'p' })).toBeVisible();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        logged.mockRestore();
    });

    it('says when the preview fails for another reason', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.preview.mockRejectedValue(new CompetitionHostingApiError(500, 'Internal error'));
        renderField({ initial: 'Regulament' });

        await userEvent.click(previewTab());

        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(
            'Previzualizarea nu a putut fi generată. Încearcă din nou.',
        );
        // The server's English message is not shown to the organizer.
        expect(alert).not.toHaveTextContent('Internal error');
        logged.mockRestore();
    });

    it('forgets a failure once the text changes', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.preview.mockRejectedValueOnce(new CompetitionHostingApiError(500, 'Internal error'));
        renderField({ initial: 'Regulament' });
        await userEvent.click(previewTab());
        await screen.findByRole('alert');

        await userEvent.click(writeTab());
        await userEvent.type(screen.getByLabelText('Descriere completă'), '!');
        mocks.preview.mockResolvedValueOnce('<p>Regulament!</p>');
        await userEvent.click(previewTab());

        expect(await screen.findByText('Regulament!', { selector: 'p' })).toBeVisible();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        logged.mockRestore();
    });

    it('says so when the server leaves nothing of the text', async () => {
        mocks.preview.mockResolvedValue('');
        renderField({ initial: '<script>alert(1)</script>' });

        await userEvent.click(previewTab());

        expect(await screen.findByText('Din acest text nu rămâne nimic de afișat.')).toBeVisible();
    });

    it('asks nothing for an empty text', async () => {
        renderField({ initial: '   ' });

        await userEvent.click(previewTab());

        expect(screen.getByText('Nu ai scris încă nimic de previzualizat.')).toBeVisible();
        expect(mocks.preview).not.toHaveBeenCalled();
    });

    it('asks nothing for a text longer than the preview takes', async () => {
        renderField({ initial: 'a'.repeat(20_001) });

        await userEvent.click(previewTab());

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Previzualizarea funcționează pentru cel mult 20.000 de caractere, iar textul are 20.001.',
        );
        expect(mocks.preview).not.toHaveBeenCalled();
    });

    it('drops an answer that arrives after the organizer went back to writing', async () => {
        let answer: (html: string) => void = () => {};
        mocks.preview.mockReturnValueOnce(
            new Promise<string>((resolve) => {
                answer = resolve;
            }),
        );
        renderField({ initial: 'Vechi' });

        await userEvent.click(previewTab());
        await userEvent.click(writeTab());
        await userEvent.clear(screen.getByLabelText('Descriere completă'));
        await userEvent.type(screen.getByLabelText('Descriere completă'), 'Nou');
        answer('<p>Vechi</p>');

        mocks.preview.mockResolvedValueOnce('<p>Nou</p>');
        await userEvent.click(previewTab());

        expect(await screen.findByText('Nou', { selector: 'p' })).toBeVisible();
        expect(screen.queryByText('Vechi', { selector: 'p' })).not.toBeInTheDocument();
    });

    it('moves between the tabs with the arrow keys', async () => {
        mocks.preview.mockResolvedValue('<p>Regulament</p>');
        renderField({ initial: 'Regulament' });

        writeTab().focus();
        expect(writeTab()).toHaveAttribute('tabindex', '0');
        expect(previewTab()).toHaveAttribute('tabindex', '-1');

        await userEvent.keyboard('{ArrowRight}');
        expect(previewTab()).toHaveFocus();
        expect(previewTab()).toHaveAttribute('aria-selected', 'true');

        await userEvent.keyboard('{Home}');
        expect(writeTab()).toHaveFocus();
        expect(writeTab()).toHaveAttribute('aria-selected', 'true');

        await userEvent.keyboard('{End}');
        expect(previewTab()).toHaveFocus();
        await waitFor(() => expect(mocks.preview).toHaveBeenCalled());
    });

    it('still previews a text the organizer may no longer edit', async () => {
        mocks.preview.mockResolvedValue('<p>Regulament</p>');
        renderField({ initial: 'Regulament', disabled: true });

        expect(screen.getByLabelText('Descriere completă')).toBeDisabled();
        await userEvent.click(previewTab());
        expect(await screen.findByText('Regulament', { selector: 'p' })).toBeVisible();
    });

    it('keeps tap targets of at least 44px', () => {
        renderField({ initial: 'Regulament' });
        expect(writeTab()).toHaveClass('min-h-11');
        expect(previewTab()).toHaveClass('min-h-11');
    });
});
