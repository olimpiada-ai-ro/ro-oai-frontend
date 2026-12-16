import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { EditorState } from '@codemirror/state';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import {
    CODE_TEXTS,
    codeTexts,
    editorTranslation,
    type EditorTexts,
} from '@/components/articles/article-editor-texts';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/types';
import en from '@/locales/en.json';

const packages = join(process.cwd(), 'node_modules');

/** The texts of the editor in a language, as `useTranslations('richTextEditor')` gives them. */
function textsIn(locale: Locale): EditorTexts {
    const messages = JSON.parse(readFileSync(join('locales', `${locale}.json`), 'utf8'));
    return createTranslator({ locale, messages, namespace: 'richTextEditor' }) as EditorTexts;
}

/** What MDXEditor has besides, and this editor does not show. */
const PARTS_NOT_SHOWN = [
    'ChangeAdmonitionType.js',
    'DialogButton.js',
    'FrontmatterEditor.js',
    'HighlightToggle.js',
    'ImageDialog.js', // the site has an image window of its own
    'InsertAdmonition.js',
    'InsertFrontmatter.js',
];
const TEXTS_NOT_SHOWN = [
    'toolbar.diffMode',
    'toolbar.removeSubscript',
    'toolbar.removeSuperscript',
    'toolbar.subscript',
    'toolbar.superscript',
];

/** The texts this editor asks MDXEditor's translation for, read from its code. */
function textsOfMdxEditor() {
    const code = join(packages, '@mdxeditor/editor/dist');
    return readdirSync(code, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.js') && !PARTS_NOT_SHOWN.includes(basename(file)))
        .flatMap((file) =>
            Array.from(
                // t("key", "English text") or t("key", "English {{value}}", { value })
                readFileSync(join(code, file), 'utf8').matchAll(
                    /\bt\(\s*(["'`])([\w.]+)\1,\s*(["'`])(.*?)\3\s*[,)]/gsu,
                ),
                (call) => ({ key: call[2], english: call[4] }),
            ),
        )
        .filter(({ key }) => !TEXTS_NOT_SHOWN.includes(key));
}

/** The texts of CodeMirror's parts that the code blocks and the Markdown view are made of. */
function textsOfCodeMirror() {
    const parts = ['autocomplete', 'commands', 'language', 'lint', 'search', 'state', 'view'];
    return new Set(
        parts.flatMap((part) =>
            Array.from(
                // phrase("text"), phrase(view, "text") and phrase(open ? "text" : "another")
                readFileSync(join(packages, '@codemirror', part, 'dist/index.js'), 'utf8').matchAll(
                    /\bphrase\(([^)]*)\)/gu,
                ),
                (call) => Array.from(call[1].matchAll(/"([^"]+)"/gu), (text) => text[1]),
            ).flat(),
        ),
    );
}

/** The keys of the texts the site's own part of the editor asks for. */
function keysOfTheSite() {
    const file = join('components', 'articles', 'article-rich-text-editor.client.tsx');
    return Array.from(
        readFileSync(file, 'utf8').matchAll(/'([a-zA-Z]+(?:\.[a-zA-Z]+)+)'/gu),
        (match) => match[1],
    );
}

/** The keys of a group of messages, "toolbar.bold" for example. */
function keysOf(messages: object, path = ''): string[] {
    return Object.entries(messages).flatMap(([key, value]) =>
        typeof value === 'object' ? keysOf(value, `${path}${key}.`) : `${path}${key}`,
    );
}

describe('texts of the article editor', () => {
    // The checks of the locale files carry these over to the other 29 languages.
    it('has a text for everything MDXEditor says, with the same values in it', () => {
        const texts = textsOfMdxEditor();
        const ours = textsIn('en');

        expect(texts.length).toBeGreaterThan(60);
        expect(
            texts.filter(({ key, english }) => {
                const values = Array.from(english.matchAll(/\{\{(\w+)\}\}/gu), (match) => match[1]);
                return (
                    !ours.has(key) ||
                    values.some((value) => !String(ours.raw(key)).includes(`{${value}}`))
                );
            }),
        ).toEqual([]);
    });

    it('has a text for everything the code editor says', () => {
        expect(Object.keys(CODE_TEXTS).sort()).toEqual([...textsOfCodeMirror()].sort());
    });

    it('has every text that somebody asks for, and no other to translate', () => {
        const asked = new Set([
            ...textsOfMdxEditor().map(({ key }) => key),
            ...Object.values(CODE_TEXTS).map((key) => `code.${key}`),
            ...keysOfTheSite(),
        ]);

        expect(keysOf(en.richTextEditor).sort()).toEqual([...asked].sort());
    });

    it('puts the values into a text as they are', () => {
        const translate = editorTranslation(textsIn('en'), 'ltr');

        expect(translate('toolbar.blockTypes.heading', '', { level: 2 })).toBe('Heading 2');
        expect(translate('toolbar.undo', '', { shortcut: 'Ctrl+Z' })).toBe('Undo Ctrl+Z');
        expect(translate('linkPreview.open', '', { url: 'https://a.example/?b=$&' })).toBe(
            'Open https://a.example/?b=$& in new window',
        );
    });

    it('lets a part without texts here speak its own English', () => {
        const translate = editorTranslation(textsIn('ro'), 'ltr');

        expect(translate('toolbar.new', 'New {{what}}, {{what}}', { what: '$&' })).toBe(
            'New $&, $&',
        );
    });

    it('keeps the order of keys and addresses on a right-to-left page', () => {
        const translate = editorTranslation(textsIn('ar'), 'rtl');
        const leftToRight = (text: string) =>
            String.fromCharCode(0x2066) + text + String.fromCharCode(0x2069);

        expect(translate('toolbar.redo', '', { shortcut: 'Ctrl+Y' })).toContain(
            leftToRight('Ctrl+Y'),
        );
        expect(translate('linkPreview.open', '', { url: 'https://a.example/' })).toContain(
            leftToRight('https://a.example/'),
        );
    });

    it.each(SUPPORTED_LOCALES)(
        'says where and how often the code editor replaced (%s)',
        (locale) => {
            const state = EditorState.create({ extensions: codeTexts(textsIn(locale)) });

            const where = state.phrase('replaced match on line $', 7);
            const often = state.phrase('replaced $ matches', 3);
            expect(where).toContain('7');
            expect(often).toContain('3');
            expect(where + often).not.toContain('$');
        },
    );

    // Who speaks to the page says the word on the button, not the name only a screen reader reads.
    it.each(SUPPORTED_LOCALES)(
        'names the buttons of the link window after their words (%s)',
        (locale) => {
            const t = textsIn(locale);

            expect(t('createLink.saveTooltip').toLowerCase()).toContain(
                t('dialogControls.save').toLowerCase(),
            );
            expect(t('createLink.cancelTooltip').toLowerCase()).toContain(
                t('dialogControls.cancel').toLowerCase(),
            );
        },
    );
});
