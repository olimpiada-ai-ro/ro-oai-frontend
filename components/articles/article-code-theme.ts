import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

/**
 * The code in the article editor, in the colours of the published code blocks (`--hl-*` in
 * `globals.css`) on the platform's papers.
 *
 * The editor's own theme is made for a white page in light mode only: its numbers and strings
 * have 1.9 to 2.8:1 on our papers, and in dark mode comments, line numbers, the cursor and
 * selected text disappear. CodeMirror lets the first theme win, and the editor puts its own
 * after these.
 */
export const articleCodeHighlight = HighlightStyle.define([
    // The families first: a kind of token without a line of its own takes its family's colour,
    // never the library's.
    {
        tag: [
            t.name,
            t.literal,
            t.operator,
            t.punctuation,
            t.content,
            t.monospace,
            t.inserted,
            t.deleted,
            t.changed,
            t.invalid,
        ],
        color: 'var(--hl-base)',
    },
    {
        tag: [t.comment, t.quote, t.meta, t.contentSeparator, t.processingInstruction],
        color: 'var(--hl-comment)',
    },
    {
        tag: [
            t.keyword,
            t.operatorKeyword,
            t.modifier,
            t.self,
            t.atom,
            t.bool,
            t.null,
            t.typeName,
            t.standard(t.name),
        ],
        color: 'var(--hl-keyword)',
    },
    { tag: [t.string, t.character, t.regexp, t.escape], color: 'var(--hl-string)' },
    {
        tag: [t.number, t.color, t.url, t.link, t.constant(t.name)],
        color: 'var(--hl-number)',
    },
    {
        tag: [t.function(t.variableName), t.function(t.propertyName), t.className, t.heading],
        color: 'var(--hl-func)',
    },
    { tag: [t.tagName, t.attributeName, t.namespace, t.labelName], color: 'var(--hl-tag)' },
    { tag: [t.annotation, t.macroName], color: 'var(--hl-meta)' },
]);

const SELECTION = 'color-mix(in oklab, var(--platform-violet) 22%, var(--platform-paper))';

export const articleCodeTheme = [
    syntaxHighlighting(articleCodeHighlight),
    EditorView.theme({
        '.cm-content': { caretColor: 'var(--platform-ink)' },
        '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--platform-ink)' },
        '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--platform-ink-muted)' },
        '.cm-activeLine, .cm-activeLineGutter': {
            backgroundColor: 'var(--platform-paper-strong)',
        },
        '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
            { backgroundColor: SELECTION },
        '.cm-selectionMatch, &.cm-focused .cm-matchingBracket': { backgroundColor: SELECTION },
    }),
];
