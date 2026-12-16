import { EditorState, type Extension } from '@codemirror/state';
import type { Translation } from '@mdxeditor/editor';
import type { useTranslations } from 'next-intl';

import { isolated, type TextDirection } from '@/lib/text-direction';

/** The messages of the article editor, `richTextEditor` in the locale files. */
export type EditorTexts = ReturnType<typeof useTranslations<'richTextEditor'>>;

/**
 * What MDXEditor says, in the page's language. It asks for every text by a key, which is the one
 * in the messages too, and hands over the values that belong into it: "Heading {level}" and
 * { level: 2 }.
 */
export function editorTranslation(t: EditorTexts, page: TextDirection): Translation {
    return (key, english, values = {}) => {
        const shown = Object.fromEntries(
            Object.entries(values).map(([name, value]) => [
                name,
                // On a Mac MDXEditor 4.6 names ⌘Y for redo, but the editor takes ⇧⌘Z there.
                isolated(key === 'toolbar.redo' && value === '⌘Y' ? '⇧⌘Z' : String(value), page),
            ]),
        );
        if (t.has(key)) return t(key, shown);

        // A part of MDXEditor the site has no texts for speaks English, as by itself.
        return Object.entries(shown).reduce(
            (text, [name, value]) => text.replaceAll(`{{${name}}}`, () => value),
            english,
        );
    };
}

/** What CodeMirror says, the editor of the code blocks and of the Markdown view: by its English. */
export const CODE_TEXTS = {
    Find: 'find',
    Replace: 'replaceWith',
    next: 'next',
    previous: 'previous',
    all: 'all',
    'match case': 'matchCase',
    regexp: 'regexp',
    'by word': 'byWord',
    replace: 'replace',
    'replace all': 'replaceAll',
    close: 'close',
    'current match': 'currentMatch',
    'on line': 'onLine',
    'replaced match on line $': 'replacedMatch',
    'replaced $ matches': 'replacedMatches',
    'Go to line': 'goToLine',
    go: 'go',
    'Fold line': 'foldLine',
    'Unfold line': 'unfoldLine',
    'folded code': 'foldedCode',
    unfold: 'unfold',
    'Folded lines': 'foldedLines',
    'Unfolded lines': 'unfoldedLines',
    to: 'to',
    'Selection deleted': 'selectionDeleted',
    Completions: 'completions',
    'Control character': 'controlCharacter',
    Diagnostics: 'diagnostics',
    'No diagnostics': 'noDiagnostics',
} as const;

export function codeTexts(t: EditorTexts): Extension {
    return EditorState.phrases.of(
        Object.fromEntries(
            Object.entries(CODE_TEXTS).map(([english, key]) => [
                english,
                // CodeMirror puts the number of a line, or of matches, in the place of the "$".
                t(`code.${key}`, { line: '$', count: '$' }),
            ]),
        ),
    );
}
