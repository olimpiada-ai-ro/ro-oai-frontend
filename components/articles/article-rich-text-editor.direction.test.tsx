// @vitest-environment jsdom
import { EditorSelection } from '@codemirror/state';
import { Direction, EditorView } from '@codemirror/view';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import { ArticleRichTextEditorClient } from '@/components/articles/article-rich-text-editor.client';
import en from '@/locales/en.json';

// CodeMirror asks where its letters stand, and jsdom, which draws none, has no answer at all.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;

const editorOf = (markdown = '') => (
    <ArticleRichTextEditorClient
        markdown={markdown}
        onChange={vi.fn()}
        imageUploadHandler={vi.fn()}
        labelId="direction-body"
        placeholder="…"
    />
);

/** Opens the Markdown view of the editor on the page. */
async function openMarkdownView(): Promise<EditorView> {
    await userEvent.setup().click(await screen.findByRole('radio', { name: 'Markdown' }));
    const element = () =>
        document.querySelector<HTMLElement>('.mdxeditor-source-editor .cm-editor');
    await waitFor(() => expect(element()).not.toBeNull());
    return EditorView.findFromDOM(element()!)!;
}

/** Puts a text in place of what the Markdown view holds. */
const write = (view: EditorView, text: string) =>
    act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));

/** Every line with the direction it runs in, its own or the page's. */
const linesOf = (view: EditorView) =>
    [...view.contentDOM.querySelectorAll('.cm-line')].map((line) =>
        `${line.closest('[dir]')?.getAttribute('dir')} ${line.textContent}`.trimEnd(),
    );

/** What is set apart in the lines, to run from left to right on its own. */
const setApartIn = (view: EditorView) =>
    [...view.contentDOM.querySelectorAll('.cm-line [dir="ltr"]')].map((part) => part.textContent);

afterEach(() => {
    document.documentElement.removeAttribute('dir');
});

describe('the Markdown view on an Arabic or Hebrew page', () => {
    it.each([
        {
            what: 'a text by its own words',
            lines: [
                'rtl ## الفكرة',
                'rtl',
                'rtl המודל טוב.',
                'rtl',
                'rtl `a`، `b`',
                'rtl',
                'ltr This one is in English (really).',
                'ltr',
                'rtl scikit-learn هي مكتبة مفتوحة المصدر.',
            ],
        },
        {
            what: 'a text that begins in Arabic to the right, however many names follow',
            lines: ['ltr In English.', 'ltr', 'rtl * نموذج Random Forest Classifier'],
        },
        {
            what: 'another text of both kinds as the one before it',
            lines: [
                'rtl الأعمدة:',
                'rtl',
                'rtl * School: نوع (A, B, C)',
                'rtl',
                'ltr In English.',
                'ltr',
                'ltr This one greets with السلام عليكم and goes on.',
            ],
        },
        {
            what: 'every item of a list by itself',
            lines: ['rtl * أولاً، نقرأ البيانات.', 'ltr * Second, we train the model.'],
        },
        {
            what: 'a table as one',
            lines: ['rtl | النموذج | الدقة |', 'rtl | - | - |', 'rtl | Random Forest | 0.91 |'],
        },
        {
            what: 'code from left to right, its comments and empty lines too',
            lines: [
                'rtl الكود:',
                'rtl',
                'ltr ```python',
                'ltr # تعليق',
                'ltr',
                'ltr for i in range(3):',
                'ltr     print(i)',
                'ltr ```',
                'rtl',
                'ltr     # تعليق',
                'rtl',
                'ltr <p>نص</p>',
                'rtl',
                'ltr <!-- ملاحظة -->',
            ],
        },
        {
            what: 'formulas and pictures without a text from left to right',
            lines: [
                'rtl الدقة:',
                'rtl',
                'ltr $$',
                'ltr \\hat{y} = \\frac{1}{n}',
                'ltr $$',
                'rtl',
                'ltr ![](/article-media/8e1327fe)',
                'rtl',
                'rtl ![مخطط](/article-media/8e1327fe-5678-4abc-9abc-123456789012)',
            ],
        },
        {
            what: 'a line without words as the text before it',
            lines: [
                'rtl',
                'rtl ---',
                'rtl',
                'ltr In English.',
                'ltr',
                'ltr * ',
                'ltr',
                'ltr 42',
                'ltr',
            ],
        },
    ])('runs $what', async ({ lines }) => {
        renderOnArabicPage(editorOf());
        const view = await openMarkdownView();

        write(view, lines.map((line) => line.slice(4)).join('\n'));
        await waitFor(() => expect(linesOf(view)).toEqual(lines.map((line) => line.trimEnd())));
    });

    it.each([
        ['code', 'اكتب `*args` أو `-1` هنا.', ['`*args`', '`-1`']],
        ['code in Hebrew', 'כתבו `*args` כאן.', ['`*args`']],
        ['code as a link', 'انظر numpy [`fit`](/a/) هنا', ['`fit`', '/a/']],
        ['code at the end of a line', 'مع numpy `*`\nنص numpy `-`', ['`*`', '`-`']],
        ['formulas', 'حيث $x_i = -1$ و \\(y\\) و \\[z\\].', ['$x_i = -1$', '\\(y\\)', '\\[z\\]']],
        ['addresses', 'انظر [هنا](/a/) و <http://b.c/>.', ['/a/', 'http://b.c/']],
        ['tags', 'في النص <b>كلمة</b>.<br>', ['<b>', '</b>', '<br>']],
        ['one by one what a list holds', 'القيم `a`، `b`، `c`', ['`a`', '`b`', '`c`']],
        ['code in brackets', 'مع numpy (`*`) هنا', ['`*`']],
        ['code after a number', 'خذ 5 `*` numpy', ['`*`']],
        ['nothing between Latin words', 'في numpy `*` scipy و numpy (as `np`) هنا', []],
        ['nothing that touches a word or number', 'رمز H<sub>2</sub>O و `a`٣ و x`y`.', []],
        ['no amounts', 'السعر $5 أو $10.', []],
        ['nothing where the line runs so itself', 'Write `x` and $y$.', []],
    ])('sets apart inside a line: %s', async (_what, line, parts) => {
        renderOnArabicPage(editorOf());
        const view = await openMarkdownView();

        write(view, line);
        await waitFor(() => expect(setApartIn(view)).toEqual(parts));
    });

    it.each([
        'اكتب `*args`، أو (`-1`)، ثم <b>كلمة</b><br>',
        'رمز H<sub>2</sub>O و `a`<b>`c`</b> هنا',
        'مع numpy (as `np`) أو `*` ثم scipy `*` pandas هنا',
        'انظر [docs](https://a.example/b/) و $x_i = -1$ و \\(y\\).',
    ])('lets the cursor through %s', async (line) => {
        renderOnArabicPage(editorOf());
        const view = await openMarkdownView();
        write(view, line);
        await waitFor(() => expect(setApartIn(view)).not.toEqual([]));

        for (const forward of [true, false]) {
            let place = EditorSelection.cursor(forward ? 0 : line.length, forward ? -1 : 1);
            const passed = new Set<string>();
            for (;;) {
                const next = view.moveByChar(place, forward);
                if (next.eq(place, true)) break;
                const name = `${next.head} ${next.assoc} ${next.bidiLevel}`;
                expect(passed).not.toContain(name);
                passed.add(name);
                place = next;
            }
            expect(place.head).toBe(forward ? line.length : 0);
        }
    });

    // Between two neighbours of one level the cursor goes round for ever, and a jump by words
    // never ends. CodeMirror sorts signs in its own way, and may do it otherwise in a new version.
    it('never sets code apart from neighbours that run its own way', async () => {
        renderOnArabicPage(editorOf());
        const view = await openMarkdownView();
        const [narrowSpace, vowelMark] = [0x202f, 0x64b].map((code) => String.fromCharCode(code));
        const signs = [
            '',
            ' ',
            '\n',
            narrowSpace,
            vowelMark,
            '(5, ',
            '(x ',
            ' x)',
            '`y`',
            ' `y` ',
        ].concat('ن|x|5|5 | 5 |٣|%| 5% |$5 |.|،|“| €| – |(|)| (|) |[|]|«'.split('|'));
        const trapping: string[] = [];
        let apart = 0;
        for (const before of signs)
            for (const after of signs)
                for (const [start, end] of [
                    ['نص', 'هنا'],
                    ['نص numpy', 'هنا'],
                    ['نص numpy (x', ') scipy'],
                ]) {
                    const text = `${start}${before}$5$${after}${end}`;
                    write(view, text);
                    apart += setApartIn(view).length;
                    for (let line = 1; line <= view.state.doc.lines; line += 1) {
                        const spans = view.bidiSpans(view.state.doc.line(line));
                        if (spans.some(({ level }, i) => level === spans[i - 1]?.level))
                            trapping.push(text);
                    }
                }
        expect(apart).toBeGreaterThan(500);
        expect(trapping).toEqual([]);
    });
});

it('tells the cursor which way a line runs, and the code in it', async () => {
    renderOnArabicPage(editorOf());
    const view = await openMarkdownView();
    write(view, 'اكتب `نص -1` هنا.\n\n```\nنص\n```');
    await waitFor(() => expect(setApartIn(view)).toEqual(['`نص -1`']));

    const { doc } = view.state;
    expect(view.textDirectionAt(doc.line(1).from)).toBe(Direction.RTL);
    expect(view.textDirectionAt(doc.line(4).from)).toBe(Direction.LTR);
    const mark = doc.line(1).text.indexOf('`');
    const around = view.bidiSpans(doc.line(1)).find(({ from, to }) => from <= mark && mark < to);
    expect(around?.dir).toBe(Direction.LTR);
});

// CodeMirror reads the first 3,000 characters at once, and the rest when the browser is idle.
it('gives the end of a long text its directions too', async () => {
    const paragraph = 'نص عربي طويل '.repeat(20).trim();
    renderOnArabicPage(editorOf(`${`${paragraph}\n\n`.repeat(25)}In English.`));
    const view = await openMarkdownView();

    const end = view.state.doc.length;
    act(() => view.dispatch({ selection: { anchor: end }, scrollIntoView: true }));
    await waitFor(() => expect(linesOf(view)).toContain('ltr In English.'));
});

it('leaves the lines of the Markdown view as they are on every other page', async () => {
    document.documentElement.dir = 'ltr';
    render(
        <NextIntlClientProvider locale="en" messages={en}>
            {editorOf()}
        </NextIntlClientProvider>,
    );
    const view = await openMarkdownView();

    write(view, 'اكتب `*args` هنا.\n\nIn English.');
    await waitFor(() => expect(view.contentDOM.textContent).toContain('In English.'));
    expect(view.contentDOM.querySelectorAll('[dir]')).toHaveLength(0);
});
