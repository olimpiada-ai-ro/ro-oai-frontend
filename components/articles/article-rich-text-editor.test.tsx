import '@testing-library/jest-dom/vitest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { GENDER_BIAS_EDITORIAL_MARKDOWN } from '@/components/articles/__fixtures__/gender-bias-editorial-markdown';
import {
    ArticleRichTextEditorClient,
    shouldApplyMdxEditorChange,
} from '@/components/articles/article-rich-text-editor.client';
import en from '@/locales/en.json';
import ro from '@/locales/ro.json';

/** The page around the editor, in one of these two languages. */
const page = (locale: 'en' | 'ro') => ({
    wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale={locale} messages={{ en, ro }[locale]}>
            {children}
        </NextIntlClientProvider>
    ),
});

describe('article rich-text editor Markdown compatibility', () => {
    it('keeps the supplied editorial byte-for-byte when MDXEditor initially normalizes it', () => {
        let controlledMarkdown = GENDER_BIAS_EDITORIAL_MARKDOWN;
        const serializerCandidate = GENDER_BIAS_EDITORIAL_MARKDOWN.replace('```text', '``` text');

        if (shouldApplyMdxEditorChange(true)) controlledMarkdown = serializerCandidate;

        expect(controlledMarkdown).toBe(GENDER_BIAS_EDITORIAL_MARKDOWN);
        expect(controlledMarkdown).toContain('# Editorial: "Gender biases shall not pass"');
        expect(controlledMarkdown).toContain('```python');
        expect(controlledMarkdown).toContain(String.raw`$$ \hat{d} = \frac{d}{||d||_2} $$`);
        expect(controlledMarkdown).toContain(String.raw`\mathbb{R}^{N \times 512}`);
    });

    it('initializes the visual editor with headings, fenced code and LaTeX intact', async () => {
        const onChange = vi.fn();
        const onError = vi.fn();
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown={GENDER_BIAS_EDITORIAL_MARKDOWN}
                onChange={onChange}
                imageUploadHandler={vi.fn()}
                labelId="editorial-body"
                placeholder="Write"
                onError={onError}
            />,
            page('ro'),
        );

        await waitFor(() =>
            expect(container.querySelector('[contenteditable="true"]')).toHaveAttribute(
                'aria-labelledby',
                'editorial-body',
            ),
        );
        expect(onError).not.toHaveBeenCalled();
        // Initial serializer normalization is deliberately ignored by the controlled form.
        expect(onChange).not.toHaveBeenCalled();
    });

    it('opens the source fallback without mutating legacy HTML when rich parsing fails', async () => {
        const legacySource = `<script>alert('test')</script>\n\n# Safe heading\n\n<Broken value={`;
        const onChange = vi.fn();
        const onError = vi.fn();
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown={legacySource}
                onChange={onChange}
                imageUploadHandler={vi.fn()}
                labelId="legacy-body"
                placeholder="Write"
                onError={onError}
            />,
            page('en'),
        );

        await waitFor(() => expect(onError).toHaveBeenCalled());
        await waitFor(() => expect(container.querySelector('.cm-editor')).toBeInTheDocument());
        expect(onChange).not.toHaveBeenCalled();
        expect(legacySource).toContain(`<script>alert('test')</script>`);
    });

    it('offers managed file upload only and sends the selected file through the upload handler', async () => {
        const user = userEvent.setup();
        const imageUploadHandler = vi
            .fn()
            .mockResolvedValue('/article-media/8e1327fe-5678-4abc-9abc-123456789012');
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown=""
                onChange={vi.fn()}
                imageUploadHandler={imageUploadHandler}
                labelId="image-body"
                placeholder="Write"
            />,
            page('en'),
        );

        await user.click(await screen.findByRole('button', { name: 'Insert image' }));
        const fileInput = screen.getByLabelText('Upload a PNG or JPEG from your device');
        expect(fileInput).toHaveAttribute('type', 'file');
        expect(fileInput).toHaveAttribute('accept', 'image/png,image/jpeg,.png,.jpg,.jpeg');
        expect(container.querySelector('input[name="src"]')).not.toBeInTheDocument();
        expect(screen.queryByText(/URL|web address|paste an image src/i)).not.toBeInTheDocument();

        const image = new File(['png'], 'projection.png', { type: 'image/png' });
        await user.upload(fileInput, image);
        await user.click(screen.getByRole('button', { name: 'Add image' }));

        await waitFor(() => expect(imageUploadHandler).toHaveBeenCalledWith(image));
    });
});

describe('article rich-text editor code-block escape regressions', () => {
    it('does not give inline CodeMirror blocks the full source-editor minimum height', () => {
        const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
        const fullHeightCodeMirrorSelectors = Array.from(
            css.matchAll(/([^{}]+)\{([^{}]*min-height:\s*(?:30|38)rem;?[^{}]*)\}/gu),
        )
            .flatMap((match) => match[1].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.includes('.cm-editor'));

        expect(fullHeightCodeMirrorSelectors.length).toBeGreaterThan(0);
        expect(
            fullHeightCodeMirrorSelectors.some(
                (selector) =>
                    selector.includes('.mdxeditor-source-editor') &&
                    selector.endsWith('.cm-editor'),
            ),
        ).toBe(true);
        expect(
            fullHeightCodeMirrorSelectors.every(
                (selector) =>
                    (selector.includes('.mdxeditor-source-editor') ||
                        selector.includes('.mdxeditor-diff-editor')) &&
                    selector.endsWith('.cm-editor'),
            ),
        ).toBe(true);
    });

    it('offers a visible localized way to continue writing after a code block', async () => {
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown={'# Ana are mere\n\n```python\nprint("Suma:", x + y)\n```'}
                onChange={vi.fn()}
                imageUploadHandler={vi.fn()}
                labelId="code-block-body"
                placeholder="Scrie articolul"
            />,
            page('ro'),
        );

        const continueButton = await screen.findByRole('button', {
            name: 'Continuă după bloc',
        });

        expect(continueButton).toBeVisible();
        expect(continueButton).toHaveClass('article-code-block__continue');
        expect(continueButton).toHaveAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
        expect(continueButton).toHaveAttribute(
            'title',
            expect.stringContaining('Ctrl sau Command + Enter'),
        );

        const codeMirrorContent = container.querySelector<HTMLElement>(
            '.article-code-block .cm-content',
        );
        const articleContent = container.querySelector<HTMLElement>(
            '[contenteditable="true"][aria-labelledby="code-block-body"]',
        );
        expect(codeMirrorContent).toBeInTheDocument();
        expect(articleContent).toBeInTheDocument();
        codeMirrorContent?.focus();
        expect(
            fireEvent.keyDown(codeMirrorContent as HTMLElement, {
                key: 'Enter',
                code: 'Enter',
                ctrlKey: true,
            }),
        ).toBe(false);
        await waitFor(() => expect(articleContent).toHaveFocus());
        await waitFor(() => expect(articleContent?.lastElementChild?.tagName).toBe('P'));
    });
});

describe('article rich-text editor texts', () => {
    it.each([
        {
            locale: 'en' as const,
            undo: 'Undo Ctrl+Z',
            redo: 'Redo Ctrl+Y',
            list: 'Block type',
            blocks: ['Paragraph', 'Quote', 'Heading'],
        },
        {
            locale: 'ro' as const,
            undo: 'Anulează (Ctrl+Z)',
            redo: 'Refă (Ctrl+Y)',
            list: 'Tipul blocului',
            blocks: ['Paragraf', 'Citat', 'Titlu'],
        },
    ])(
        'tells the six headings apart and names the undo and redo keys ($locale)',
        async ({ locale, undo, redo, list, blocks: [paragraph, quote, heading] }) => {
            const user = userEvent.setup();
            render(
                <ArticleRichTextEditorClient
                    markdown="## Text"
                    onChange={vi.fn()}
                    imageUploadHandler={vi.fn()}
                    labelId="texts-body"
                    placeholder="Write"
                />,
                page(locale),
            );

            expect(await screen.findByRole('radio', { name: undo })).toBeInTheDocument();
            expect(screen.getByRole('radio', { name: redo })).toBeInTheDocument();

            await user.click(screen.getByRole('combobox', { name: list }));
            const options = await screen.findAllByRole('option');
            expect(options.map((option) => option.textContent)).toEqual([
                paragraph,
                quote,
                ...[1, 2, 3, 4, 5, 6].map((level) => `${heading} ${level}`),
            ]);
        },
    );

    // MDXEditor leaves these without a name of their own.
    it('names the buttons that make a table larger, and the areas for code', async () => {
        render(
            <ArticleRichTextEditorClient
                markdown={'| a |\n| - |\n| 1 |\n\n```python\nx = 1\n```'}
                onChange={vi.fn()}
                imageUploadHandler={vi.fn()}
                labelId="names-body"
                placeholder="Write"
            />,
            page('en'),
        );

        expect(await screen.findByRole('button', { name: 'Add a column' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add a row' })).toBeInTheDocument();
        expect(await screen.findByRole('textbox', { name: 'Code' })).toHaveTextContent('x = 1');
    });

    it('names the Markdown view after the field', async () => {
        const user = userEvent.setup();
        render(
            <>
                <span id="source-body">Article body</span>
                <ArticleRichTextEditorClient
                    markdown="Text"
                    onChange={vi.fn()}
                    imageUploadHandler={vi.fn()}
                    labelId="source-body"
                    placeholder="Write"
                />
            </>,
            page('en'),
        );

        await user.click(await screen.findByRole('radio', { name: 'Markdown' }));
        await waitFor(() =>
            expect(screen.getByRole('textbox', { name: 'Article body' })).toHaveClass('cm-content'),
        );
    });

    it('speaks the page language in the code blocks and in the Markdown view too', async () => {
        const user = userEvent.setup();
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown={'```python\nx = 1\n```'}
                onChange={vi.fn()}
                imageUploadHandler={vi.fn()}
                labelId="code-texts-body"
                placeholder="Scrie"
            />,
            page('ro'),
        );
        /** Opens the find window of one of the two code editors, and gives its field. */
        const findFieldOf = async (editor: string) => {
            await waitFor(() => expect(container.querySelector(editor)).toBeInTheDocument());
            const area = container.querySelector(editor) as HTMLElement;
            fireEvent.keyDown(area, { key: 'f', ctrlKey: true });
            return area.closest('.cm-editor')?.querySelector('input[name="search"]');
        };

        expect(await findFieldOf('.article-code-block .cm-content')).toHaveAttribute(
            'placeholder',
            'Caută',
        );
        await user.click(screen.getByRole('radio', { name: 'Markdown' }));
        expect(await findFieldOf('.mdxeditor-source-editor .cm-content')).toHaveAttribute(
            'placeholder',
            'Caută',
        );
    });

    it('keeps its code editors when the page brings the same texts anew', async () => {
        const editor = (messages: typeof en) => (
            <NextIntlClientProvider locale="en" messages={messages}>
                <ArticleRichTextEditorClient
                    markdown={'```python\nx = 1\n```'}
                    onChange={onChange}
                    imageUploadHandler={uploadImage}
                    labelId="refresh-body"
                    placeholder="Write"
                />
            </NextIntlClientProvider>
        );
        const onChange = vi.fn();
        const uploadImage = vi.fn();
        const { rerender } = render(editor(en));
        const area = await screen.findByRole('textbox', { name: 'Code' });

        // As after router.refresh(): whoever types in a code block goes on typing there.
        rerender(editor(structuredClone(en)));
        await waitFor(() => expect(screen.getByRole('textbox', { name: 'Code' })).toBe(area));
    });

    it('names the link window and ties its address field to the label', async () => {
        const user = userEvent.setup();
        const { container } = render(
            <ArticleRichTextEditorClient
                markdown="A [link](https://a.example/)"
                onChange={vi.fn()}
                imageUploadHandler={vi.fn()}
                labelId="link-body"
                placeholder="Write"
            />,
            page('en'),
        );
        await waitFor(() => expect(container.querySelector('a')).toBeInTheDocument());
        await user.click(container.querySelector('a') as HTMLElement);
        await user.click(await screen.findByRole('button', { name: 'Edit link URL' }));

        expect(await screen.findByLabelText('URL')).toHaveValue('https://a.example/');
        expect(screen.getByRole('dialog', { name: 'Edit link URL' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save link' })).toHaveTextContent('Save');
    });
});
