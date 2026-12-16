import { tokenizeHtml } from '@/lib/html-tokens';

export type TextDirection = 'ltr' | 'rtl';

/** Elements whose text says nothing about the language around them: code and variables. */
const CODE_ELEMENTS = new Set(['pre', 'code', 'kbd', 'samp', 'var']);

/** The marks of formulas, as the formula renderer reads them, the longer ones first. */
const FORMULA_MARKS: ReadonlyArray<readonly [open: string, close: string]> = [
    ['$$', '$$'],
    ['\\[', '\\]'],
    ['\\(', '\\)'],
    ['$', '$'],
];
/** Character references such as `&nbsp;`. */
const CHARACTER_REFERENCE = /&#?\w{1,32};/g;
/** A word: its letters and the marks over and under them. A Chinese character is one. */
const WORD = /\p{Script=Han}|\p{L}[\p{L}\p{M}]*/gu;
const RIGHT_TO_LEFT_WORD = /^[\p{Script=Arabic}\p{Script=Hebrew}]/u;

/**
 * A text runs against the page only when fewer than this share of its words are of the page's
 * kind. Between the two kinds of text there is a wide gap: of the problems on the Arabic and
 * Hebrew site, the titles in these languages have at least half their words in Arabic or Hebrew
 * letters, for all their names in Latin ones ("مشروع OROBOROUS"), the descriptions at least
 * 61 %, and the texts still in English or Romanian none. Words, not letters: such a name is
 * longer than the word or two around it. A Romanian text quoting Arabic words stays left to
 * right on a Romanian page all the same.
 */
const PAGE_KIND_SHARE = 0.4;

/** The text without what stands between each pair of the marks, in time linear in its length. */
function withoutDelimited(text: string, open: string, close: string): string {
    let kept = '';
    let from = 0;
    for (;;) {
        const start = text.indexOf(open, from);
        if (start === -1) break;
        const end = text.indexOf(close, start + open.length);
        if (end === -1) break;
        kept += `${text.slice(from, start)} `;
        from = end + close.length;
    }
    return kept + text.slice(from);
}

/**
 * The direction of a text someone wrote, for its `dir`, on a page that runs in the direction
 * given: a problem without an Arabic translation is shown in English on the Arabic site, and
 * reads from left to right there too. Undefined if it has no words outside formulas: then it
 * runs as the element around it does.
 *
 * It goes by all the words. `dir="auto"` goes by the first letter, and many an Arabic or Hebrew
 * text begins with a name such as "Bank Marketing" or "DialectRO".
 */
export function textDirection(text: string, page: TextDirection): TextDirection | undefined {
    let words = text;
    for (const [open, close] of FORMULA_MARKS) words = withoutDelimited(words, open, close);
    words = words.replace(CHARACTER_REFERENCE, ' ');

    const all = words.match(WORD) ?? [];
    if (all.length === 0) return undefined;
    const rightToLeft = all.filter((word) => RIGHT_TO_LEFT_WORD.test(word)).length;
    const pageKind = page === 'rtl' ? rightToLeft : all.length - rightToLeft;
    if (pageKind >= all.length * PAGE_KIND_SHARE) return page;
    return page === 'rtl' ? 'ltr' : 'rtl';
}

/** Invisible marks: what stands between them runs its own way, whatever is around it. */
const ISOLATE = { ltr: String.fromCharCode(0x2066), rtl: String.fromCharCode(0x2067) };
const END_OF_ISOLATE = String.fromCharCode(0x2069);

/**
 * A text to put inside a translated sentence, where no element can carry its `dir`: a lesson called
 * "Will it rain?" in an Arabic one. If it runs against the page it is set apart there, and its
 * question mark stays with it; otherwise it is left as it is.
 */
export function isolated(text: string, page: TextDirection): string {
    const direction = textDirection(text, page);
    if (!direction || direction === page) return text;
    return ISOLATE[direction] + text + END_OF_ISOLATE;
}

/** As {@link textDirection}, for HTML: by the words of its text, outside code. */
export function htmlDirection(html: string, page: TextDirection): TextDirection | undefined {
    let codeDepth = 0;
    let words = '';
    for (const token of tokenizeHtml(html)) {
        if (token.type === 'text') {
            if (codeDepth === 0) words += html.slice(token.start, token.end);
        } else if (token.type === 'startTag' && CODE_ELEMENTS.has(token.name)) {
            codeDepth += 1;
        } else if (token.type === 'endTag' && CODE_ELEMENTS.has(token.name)) {
            codeDepth = Math.max(0, codeDepth - 1);
        }
    }
    return textDirection(words, page);
}
