import { syntaxTree } from '@codemirror/language';
import { type EditorState, type Extension, type Range, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, Direction, EditorView } from '@codemirror/view';

import { textDirection, type TextDirection } from '@/lib/text-direction';

/** Code as the Markdown parser names it: whole blocks, and pieces inside a text. */
const CODE_BLOCKS = new Set(['FencedCode', 'CodeBlock', 'HTMLBlock', 'CommentBlock']);
const CODE_PIECES = new Set(['InlineCode', 'URL', 'HTMLTag']);
/** Formulas, which are plain text to that parser. */
const FORMULA = /\$\$[^$]+\$\$|\$[^$\n]+\$|\\\((?:[^\\]|\\[^()])+\\\)|\\\[(?:[^\\]|\\[^[\]])+\\\]/g;
/** Stands for each character of a piece of code while the text around it is read. */
const CODE = '\ufffc';

/** Arabic and Hebrew letters, as CodeMirror 6.44 sorts them. It takes –, “ and € for Latin ones. */
const RTL =
    '\\u0590-\\u05f4\\u061b-\\u064a\\u066e\\u066f\\u0671-\\u06d5\\u06fa-\\u08ac\\ufb50-\\ufdff';
/** Spaces, marks and code: they run as the words around them do. */
const SIGNS =
    `\\u0670\\u06d6-\\u06ef\\u0600-\\u061a\\u064b-\\u066d\\u2000-\\u200c${CODE}` +
    `\\t -'*-/:-@\\\\^-\`|~-©«-±´¶-¸»-¿×÷`;
/** With numbers, all that may stand between two words. */
const NEUTRAL_STRETCH = new RegExp(`[${SIGNS}0-9²³¹\\u06f0-\\u06f9]+`, 'g');
/** Brackets are marks too, but with a word in them, or a number that may belong to a word. */
const NEUTRAL_BRACKETS = new RegExp(`\\([${SIGNS}]*\\)|\\[[${SIGNS}]*\\]`, 'g');
const CODE_STRETCH = new RegExp(`${CODE}+`, 'g');
/**
 * What may stand right before code that is set apart: no Latin letter, no number or sign of one,
 * and no closing bracket, which may go with a Latin word in it. Right after the code, that may.
 */
const BEFORE_CODE = ` \\t\\n\\u00a0!"&'(*-/:-@[\\\\^-\`{|~«»،${RTL}`;
const MAY_PRECEDE = new RegExp(`^[${BEFORE_CODE}]?$`);
const MAY_FOLLOW = new RegExp(`^[)\\]}${BEFORE_CODE}]?$`);
const RTL_OR_END = new RegExp(`^[\\n${RTL}]?$`);

/**
 * Finds the code in an Arabic text that can be set apart, to run from left to right: where only
 * marks and numbers stand between it and an Arabic word or the end of the line. Elsewhere, as in
 * "numpy (as `np`)", it stays with the Latin words around it: set apart from neighbours that run
 * its own way, it would trap the cursor, which CodeMirror takes round between them for ever.
 */
function* codeToSetApart(text: string) {
    const read = text
        .replace(CODE_STRETCH, (code, at: number) =>
            MAY_PRECEDE.test(text.charAt(at - 1)) && MAY_FOLLOW.test(text.charAt(at + code.length))
                ? code
                : 'a'.repeat(code.length),
        )
        .replace(NEUTRAL_BRACKETS, (pair) => ` ${pair.slice(1, -1)} `);
    for (const { 0: stretch, index } of read.matchAll(NEUTRAL_STRETCH)) {
        const ends = [read.charAt(index - 1), read.charAt(index + stretch.length)];
        if (!ends.some((end) => RTL_OR_END.test(end))) continue;
        for (const { 0: code, index: at } of stretch.matchAll(CODE_STRETCH))
            yield { from: index + at, to: index + at + code.length };
    }
}

const RIGHT_TO_LEFT_WORD = /[\p{Script=Arabic}\p{Script=Hebrew}،؛؟]/u;
const BEGINS_RIGHT_TO_LEFT = new RegExp(`^\\P{L}*${RIGHT_TO_LEFT_WORD.source}`, 'u');

/** The direction of a block by its words, undefined where it has none. */
function directionOf(text: string, textBefore: TextDirection): TextDirection | undefined {
    const direction = textDirection(text, 'rtl');
    if (!RIGHT_TO_LEFT_WORD.test(text)) return direction;
    return BEGINS_RIGHT_TO_LEFT.test(text) || direction === 'rtl' ? 'rtl' : textBefore;
}

const LEFT_TO_RIGHT_LINE = Decoration.line({ attributes: { dir: 'ltr' } });
const LEFT_TO_RIGHT_PART = Decoration.mark({
    class: 'cm-iso',
    attributes: { dir: 'ltr' },
    bidiIsolate: Direction.LTR,
});

/** The lines that run from left to right, and the code in the others. */
function leftToRight(state: EditorState): DecorationSet {
    const { doc } = state;
    const found: Range<Decoration>[] = [];
    let nextLine = 1;
    const runLinesUpTo = (last: number, direction: TextDirection) => {
        for (; nextLine <= last; nextLine += 1)
            if (direction === 'ltr') found.push(LEFT_TO_RIGHT_LINE.range(doc.line(nextLine).from));
    };

    let textBefore: TextDirection = 'rtl';
    let text = '';
    let readUpTo = 0;
    syntaxTree(state).iterate({
        enter(node) {
            if (node.type.is('LeafBlock')) {
                text = '';
                readUpTo = node.from;
            } else if (CODE_PIECES.has(node.name)) {
                text += doc.sliceString(readUpTo, node.from) + CODE.repeat(node.to - node.from);
                readUpTo = node.to;
                return false;
            }
        },
        leave(node) {
            if (!node.type.is('LeafBlock')) return;
            // The empty lines before the block.
            runLinesUpTo(doc.lineAt(node.from).number - 1, textBefore);

            const last = doc.lineAt(node.to).number;
            if (CODE_BLOCKS.has(node.name)) {
                runLinesUpTo(last, 'ltr');
                return;
            }
            text += doc.sliceString(readUpTo, node.to);
            text = text.replace(FORMULA, (formula) => CODE.repeat(formula.length));
            const own = directionOf(text, textBefore);
            textBefore = own ?? textBefore;
            const hasCode = text.includes(CODE);
            const direction = own ?? (hasCode ? 'ltr' : textBefore);
            runLinesUpTo(last, direction);

            if (!hasCode || direction === 'ltr') return;
            for (const { from, to } of codeToSetApart(text))
                found.push(LEFT_TO_RIGHT_PART.range(node.from + from, node.from + to));
        },
    });
    runLinesUpTo(doc.lines, textBefore);

    return Decoration.set(found, true);
}

const leftToRightField = StateField.define<DecorationSet>({
    create: leftToRight,
    update: (value, { docChanged, startState, state }) =>
        docChanged || syntaxTree(state) !== syntaxTree(startState) ? leftToRight(state) : value,
    provide: (field) => [
        EditorView.outerDecorations.from(field),
        EditorView.bidiIsolatedRanges.from(field),
    ],
});

/**
 * For the Markdown view of an Arabic or Hebrew page, which shows texts and code in one: each
 * block runs in the direction of its own words, and code from left to right, inside an Arabic
 * line too. All from right to left, `print(i):` ended in front and `*args` read as "args*".
 *
 * A block goes by its words as a textarea does ({@link textDirection}), but one that begins in
 * Arabic or Hebrew stays on the right: "نموذج Random Forest" would change sides while the name is
 * typed. Another with few such words, "School: نوع (A, B, C)", goes on as the text before it, and
 * so does a line with nothing to read: there the cursor waits.
 */
export const articleLineDirections: Extension = [
    leftToRightField,
    EditorView.perLineTextDirection.of(true),
];
