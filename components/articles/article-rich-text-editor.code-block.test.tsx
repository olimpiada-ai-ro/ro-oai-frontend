// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { undoDepth } from '@codemirror/commands';
import { language } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { EditorView } from '@codemirror/view';
import { $createCodeBlockNode, lexical } from '@mdxeditor/editor';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { ArticleRichTextEditorClient } from '@/components/articles/article-rich-text-editor.client';
import en from '@/locales/en.json';

// CodeMirror asks where its letters stand, and jsdom, which draws none, has no answer at all.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;

/** Opens the editor with this article. */
function openEditor(markdown: string, onChange = vi.fn()) {
    render(
        <NextIntlClientProvider locale="en" messages={en}>
            <ArticleRichTextEditorClient
                markdown={markdown}
                onChange={onChange}
                imageUploadHandler={vi.fn()}
                labelId="code-block-body"
                placeholder="Write"
            />
        </NextIntlClientProvider>,
    );
}

/** Opens an article with a block of code: the box, its row with the list of languages, the code. */
async function openCodeBlock() {
    openEditor('Text\n\n```python\nimport numpy as np\n```');
    const code = await screen.findByRole('textbox', { name: 'Code' });
    const list = screen.getByRole('combobox', { name: 'Language' });
    const row = list.closest('div')!;
    return { code, list, row, box: row.parentElement! };
}

describe('the list of languages of a code block', () => {
    beforeAll(() => {
        // In the order of the browser: the library's own styles arrive last.
        for (const file of ['app/globals.css', 'node_modules/@mdxeditor/editor/dist/style.css']) {
            const style = document.createElement('style');
            style.textContent = readFileSync(file, 'utf8');
            document.head.append(style);
        }
    });

    it('has a row of its own above the code, and covers none of it', async () => {
        const { code, row } = await openCodeBlock();

        expect(getComputedStyle(row).position).toBe('static');
        expect(row.compareDocumentPosition(code)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    // The box cuts off what leaves it, so the margins may not be larger than its padding.
    it('stands in the corner of the box', async () => {
        const { row, box } = await openCodeBlock();
        const { marginTop, marginRight, marginLeft, justifyContent } = getComputedStyle(row);
        const { paddingTop, paddingRight, paddingLeft } = getComputedStyle(box);

        expect([marginTop, marginRight, marginLeft]).toEqual(
            [paddingTop, paddingRight, paddingLeft].map((padding) => `-${padding}`),
        );
        expect(justifyContent).toBe('flex-end');
    });

    it('leaves a click beside it to the code, so that nothing typed next is lost', async () => {
        const { code, row } = await openCodeBlock();

        await userEvent.setup().click(row);

        expect(document.activeElement).toBe(code);
    });

    it('keeps a press on itself', async () => {
        const { code, list } = await openCodeBlock();

        expect(fireEvent.mouseDown(list)).toBe(true); // not prevented: the list opens
        expect(document.activeElement).not.toBe(code);
    });
});

describe('a code block whose language takes long to arrive', () => {
    const python = languages.find(({ name }) => name === 'Python')!;
    const languageOf = (code: HTMLElement) => EditorView.findFromDOM(code)!.state.facet(language);

    /** Holds the file of Python back, as a slow network does, until the function given back is called. */
    function holdPython() {
        const load = python.load.bind(python);
        let arrive = () => {};
        vi.spyOn(python, 'load').mockImplementation(
            () =>
                new Promise((resolve, reject) => {
                    arrive = () => void load().then(resolve, reject);
                }),
        );
        return () => arrive();
    }

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('takes the cursor when "Insert code block" makes it', async () => {
        holdPython();
        openEditor('Text');

        await userEvent
            .setup()
            .click(await screen.findByRole('button', { name: /insert code block/i }));

        await waitFor(() =>
            expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Code' })),
        );
    });

    it('can be read and written before it has the colours of its language', async () => {
        const arrive = holdPython();
        openEditor('```python\nimport numpy as np\n```');
        const code = await screen.findByRole('textbox', { name: 'Code' });

        expect(code.textContent).toBe('import numpy as np');
        expect(languageOf(code)).toBeNull();

        arrive();
        await waitFor(() => expect(languageOf(code)?.name).toBe('python'));
    });

    it('does not count the arrival of the colours as a change of the article', async () => {
        const onChange = vi.fn();
        const arrive = holdPython();
        openEditor('```python\nx = 1\n```', onChange);
        const code = await screen.findByRole('textbox', { name: 'Code' });

        arrive();
        await waitFor(() => expect(languageOf(code)?.name).toBe('python'));
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps its code, without colours, when the file of its language cannot be had', async () => {
        vi.spyOn(python, 'load').mockRejectedValue(new Error('No network'));
        openEditor('```python\nx = 1\n```');
        const code = await screen.findByRole('textbox', { name: 'Code' });
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(code.textContent).toBe('x = 1');
        expect(languageOf(code)).toBeNull();
    });
});

describe('the shortcut that turns a line into a block of code', () => {
    /** The article, opened with this text, and the editor behind it. */
    async function openArticle(markdown: string) {
        const onChange = vi.fn();
        openEditor(markdown, onChange);
        const article = await waitFor(() => {
            const element = document.querySelector('.article-rich-editor__content');
            expect(element).not.toBeNull();
            return element as HTMLElement & { __lexicalEditor: lexical.LexicalEditor };
        });
        const editor = article.__lexicalEditor;
        const update = (change: () => void) =>
            act(async () => editor.update(change, { discrete: true }));
        const line = (n: number) => lexical.$getRoot().getChildAtIndex<lexical.ElementNode>(n)!;

        return {
            editor,
            update,
            line,
            /** The Markdown of the article, as the page gets it. */
            markdown: () => onChange.mock.lastCall?.[0] ?? markdown,
            /** Puts the cursor at the start of a line. */
            place: (n: number) => update(() => void line(n).selectStart()),
            /** Puts the cursor on a new line after this one. */
            newLine: (n: number) => update(() => void line(n).selectEnd().insertParagraph()),
            /** Writes at the cursor letter by letter, as a person does. */
            type: async (text: string) => {
                for (const letter of text) {
                    await update(() => {
                        const selection = lexical.$getSelection();
                        if (lexical.$isRangeSelection(selection)) selection.insertText(letter);
                    });
                }
            },
        };
    }
    const code = () => screen.findByRole('textbox', { name: 'Code' });

    it('puts the cursor into the block, at the end of the article too', async () => {
        const { newLine, type, markdown } = await openArticle('Text');
        await newLine(0);

        await type('```sql ');

        await waitFor(async () => expect(document.activeElement).toBe(await code()));
        expect(markdown()).toBe('Text\n\n```sql\n```');
    });

    it('does so with Enter after the three signs as well', async () => {
        const { editor, newLine, type, markdown } = await openArticle('Text');
        await newLine(0);
        await type('```');

        await act(async () => editor.dispatchCommand(lexical.KEY_ENTER_COMMAND, null));

        await waitFor(async () => expect(document.activeElement).toBe(await code()));
        expect(markdown()).toBe('Text\n\n```\n```');
    });

    it('keeps the rest of its line as the code, with the cursor before it', async () => {
        const { place, type, markdown } = await openArticle('One.\n\nabc');
        await place(1);

        await type('```sql ');

        await waitFor(async () => expect((await code()).textContent).toBe('abc'));
        const { state } = EditorView.findFromDOM(await code())!;
        expect(document.activeElement).toBe(await code());
        expect(state.selection.main.head).toBe(0);
        expect(undoDepth(state)).toBe(0); // the text was there before: undo leaves it
        await waitFor(() => expect(markdown()).toBe('One.\n\n```sql\nabc\n```'));
    });

    it.each([
        {
            what: 'that takes the place of another line',
            change: (line: lexical.ElementNode) => {
                line.selectPrevious();
                line.replace($createCodeBlockNode({ code: '' }));
            },
        },
        {
            what: 'that comes before a line with the signs',
            signs: '```sql',
            change: (line: lexical.ElementNode) => {
                line.insertBefore($createCodeBlockNode({ code: '' }));
            },
        },
    ])('leaves a block alone $what', async ({ signs = '', change }) => {
        const { place, type, update, line } = await openArticle('One.\n\nabc');
        await place(1);
        await type(signs);

        await update(() => change(line(1)));
        await new Promise((resolve) => setTimeout(resolve, 150));

        expect((await code()).textContent).toBe('');
        expect(document.activeElement).not.toBe(await code());
    });
});

describe('a click beside the code of a block', () => {
    const CODE = 'def f(x):\n    y = x + 1\n    return y\n\nprint(f(1))';

    /** Opens the code with its language, and presses beside it at the height of a line (from 1). */
    async function openCode() {
        openEditor('```python\n' + CODE + '\n```');
        const code = await screen.findByRole('textbox', { name: 'Code' });
        const view = EditorView.findFromDOM(code)!;
        await waitFor(() => expect(view.state.facet(language)?.name).toBe('python'));
        const gutter = (name: string) => view.dom.querySelector(`.cm-gutter.${name}`)!;
        return {
            code,
            view,
            /** The line of the cursor (from 1). */
            line: () => view.state.doc.lineAt(view.state.selection.main.head).number,
            /** Presses the element at the height of this line. */
            press: (element: Element, line: number) => {
                const { top, bottom } = view.lineBlockAt(view.state.doc.line(line).from);
                const clientY = view.documentTop + (top + bottom) / 2;
                return fireEvent.mouseDown(element, { clientX: 5, clientY });
            },
            numbers: gutter('cm-lineNumbers'),
            arrows: gutter('cm-foldGutter'),
        };
    }

    it('goes to the line of a line number', async () => {
        const { code, line, press, numbers } = await openCode();

        expect(press(numbers, 3)).toBe(false); // the article does not take the focus
        expect(document.activeElement).toBe(code);
        expect(line()).toBe(3);

        press(numbers, 1);
        expect(line()).toBe(1);
    });

    it('goes to the code from its edge as well', async () => {
        const { code, line, press } = await openCode();
        const box = code.closest('.article-code-block')!.firstElementChild!;

        press(box, 5);

        expect(document.activeElement).toBe(code);
        expect(line()).toBe(5);
    });

    it.each([
        { beside: 'an arrow that folds another part', from: CODE.length, target: 'arrows' },
        {
            beside: 'an arrow whose part ends at the cursor',
            from: CODE.indexOf('\n\n'),
            target: 'arrows',
        },
        { beside: 'the empty row above', from: CODE.length, target: 'row' },
    ] as const)('leaves the cursor where it is beside $beside', async ({ from, target }) => {
        const { code, view, press, arrows } = await openCode();
        const row = screen.getByRole('combobox', { name: 'Language' }).closest('div')!;
        view.dispatch({ selection: { anchor: from } });

        press(target === 'row' ? row : arrows, 1);

        expect(document.activeElement).toBe(code);
        expect(view.state.selection.main.head).toBe(from);
    });

    // Folded away with its part, the cursor would stand where nobody sees it.
    it('puts the cursor in front of the part that an arrow folds around it', async () => {
        const { view, press, arrows } = await openCode();
        view.dispatch({ selection: { anchor: CODE.indexOf('return') } });

        press(arrows, 1);

        expect(view.state.selection.main.head).toBe(CODE.indexOf('\n'));
    });

    it('leaves the find window to itself', async () => {
        const { code, press } = await openCode();
        fireEvent.keyDown(code, { key: 'f', ctrlKey: true });
        const field = await waitFor(() => {
            const input = document.querySelector('.article-code-block .cm-search input');
            expect(input).not.toBeNull();
            return input!;
        });

        expect(press(field, 3)).toBe(true);
    });
});
