/**
 * A piece of HTML, from `start` up to `end`, as a browser's tokenizer reads it. Code that changes
 * HTML as a string may change `text` only, and keep everything else as it is written.
 */
export type HtmlToken =
    | { type: 'text'; start: number; end: number }
    | { type: 'startTag'; start: number; end: number; name: string; selfClosing: boolean }
    | { type: 'endTag'; start: number; end: number; name: string }
    /**
     * Comments, doctypes, whole `<svg>` and `<math>` elements, the content of `<style>` and the
     * like, and a rest that is not safe to read.
     */
    | { type: 'other'; start: number; end: number };

/** An attribute of a tag: its name, its value, and where it is written in the tag. */
export type HtmlAttribute = { name: string; value: string; start: number; end: number };

/** A heading element as written: its level, its start tag's attributes and its content. */
export type HtmlHeading = { level: number; attributes: HtmlAttribute[]; content: string };

/** Elements whose content a browser reads as text up to their end tag, in HTML. */
const RAW_TEXT_ELEMENTS = new Set([
    'iframe',
    'noembed',
    'noframes',
    'noscript',
    'script',
    'style',
    'textarea',
    'title',
    'xmp',
]);

/** Start tags that end `<svg>` and `<math>` for a browser (`font` with some attributes only). */
const HTML_ONLY_ELEMENTS = new Set(
    (
        'b big blockquote body br center code dd div dl dt em embed font h1 h2 h3 h4 h5 h6 head hr i ' +
        'img li listing menu meta nobr ol p pre ruby s small span strong strike sub sup table tt u ul var'
    ).split(' '),
);

/** Elements of `<svg>` and `<math>` in which a browser reads tags as HTML. */
const INTEGRATION_POINTS = new Set(
    'annotation-xml desc foreignobject mi mn mo ms mtext title'.split(' '),
);

const TAB = 0x09;
const LINE_FEED = 0x0a;
const FORM_FEED = 0x0c;
const CARRIAGE_RETURN = 0x0d;
const SPACE = 0x20;
const EXCLAMATION_MARK = 0x21;
const QUOTATION_MARK = 0x22;
const APOSTROPHE = 0x27;
const SOLIDUS = 0x2f;
const LESS_THAN_SIGN = 0x3c;
const EQUALS_SIGN = 0x3d;
const GREATER_THAN_SIGN = 0x3e;
const QUESTION_MARK = 0x3f;

/** The end of a comment: `-->` or `--!>`. */
const COMMENT_END = /--!?>/g;

function isWhitespace(code: number): boolean {
    // A carriage return reaches the tokenizer as a line feed.
    return (
        code === TAB ||
        code === LINE_FEED ||
        code === FORM_FEED ||
        code === CARRIAGE_RETURN ||
        code === SPACE
    );
}

function isAsciiAlpha(code: number): boolean {
    return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function toAsciiLowerCase(text: string): string {
    return text.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
}

// The tokenizer's states inside a tag (HTML Living Standard, "Tokenization"), and its end.
const TAG_NAME = 0;
const BEFORE_ATTRIBUTE_NAME = 1;
const ATTRIBUTE_NAME = 2;
const AFTER_ATTRIBUTE_NAME = 3;
const BEFORE_ATTRIBUTE_VALUE = 4;
const ATTRIBUTE_VALUE_DOUBLE_QUOTED = 5;
const ATTRIBUTE_VALUE_SINGLE_QUOTED = 6;
const ATTRIBUTE_VALUE_UNQUOTED = 7;
const AFTER_ATTRIBUTE_VALUE_QUOTED = 8;
const SELF_CLOSING_START_TAG = 9;
const TAG_END = 10;

/** The tokenizer's state in a tag after the character `code`, from `state`. */
function nextTagState(state: number, code: number): number {
    if (state === ATTRIBUTE_VALUE_DOUBLE_QUOTED) {
        return code === QUOTATION_MARK ? AFTER_ATTRIBUTE_VALUE_QUOTED : state;
    }
    if (state === ATTRIBUTE_VALUE_SINGLE_QUOTED) {
        return code === APOSTROPHE ? AFTER_ATTRIBUTE_VALUE_QUOTED : state;
    }
    // Anywhere but in a quoted value, `>` ends the tag.
    if (code === GREATER_THAN_SIGN) return TAG_END;
    const whitespace = isWhitespace(code);
    switch (state) {
        case TAG_NAME:
            if (whitespace) return BEFORE_ATTRIBUTE_NAME;
            return code === SOLIDUS ? SELF_CLOSING_START_TAG : state;
        case BEFORE_ATTRIBUTE_NAME:
            // Here `=` starts the name of an attribute, as any other character does.
            if (whitespace) return state;
            return code === SOLIDUS ? SELF_CLOSING_START_TAG : ATTRIBUTE_NAME;
        case ATTRIBUTE_NAME:
            if (whitespace) return AFTER_ATTRIBUTE_NAME;
            if (code === SOLIDUS) return SELF_CLOSING_START_TAG;
            return code === EQUALS_SIGN ? BEFORE_ATTRIBUTE_VALUE : state;
        case AFTER_ATTRIBUTE_NAME:
            if (whitespace) return state;
            if (code === SOLIDUS) return SELF_CLOSING_START_TAG;
            return code === EQUALS_SIGN ? BEFORE_ATTRIBUTE_VALUE : ATTRIBUTE_NAME;
        case BEFORE_ATTRIBUTE_VALUE:
            // Only here does a quote start a quoted value.
            if (whitespace) return state;
            if (code === QUOTATION_MARK) return ATTRIBUTE_VALUE_DOUBLE_QUOTED;
            return code === APOSTROPHE ? ATTRIBUTE_VALUE_SINGLE_QUOTED : ATTRIBUTE_VALUE_UNQUOTED;
        case ATTRIBUTE_VALUE_UNQUOTED:
            // Quotes in an unquoted value are part of it.
            return whitespace ? BEFORE_ATTRIBUTE_NAME : state;
        case AFTER_ATTRIBUTE_VALUE_QUOTED:
            if (whitespace) return BEFORE_ATTRIBUTE_NAME;
            return code === SOLIDUS ? SELF_CLOSING_START_TAG : ATTRIBUTE_NAME;
        default:
            // After a `/`: one not followed by `>` is dropped.
            if (whitespace) return BEFORE_ATTRIBUTE_NAME;
            return code === SOLIDUS ? state : ATTRIBUTE_NAME;
    }
}

/**
 * Reads a tag whose name starts at `from` as a browser does. Returns where its name and the tag
 * end, or null when the input ends inside it.
 */
function scanTag(
    html: string,
    from: number,
): { nameEnd: number; end: number; selfClosing: boolean } | null {
    let state = TAG_NAME;
    let nameEnd = from;
    for (let i = from; i < html.length; i++) {
        const next = nextTagState(state, html.charCodeAt(i));
        if (state === TAG_NAME && next !== TAG_NAME) nameEnd = i;
        if (next === TAG_END) {
            return { nameEnd, end: i + 1, selfClosing: state === SELF_CLOSING_START_TAG };
        }
        state = next;
    }
    return null;
}

/**
 * The attributes of `tag`, a whole start or end tag as written, as a browser reads them; null
 * when `tag` is anything else. Names are in lower case and values as written, without quotes or
 * decoding. Of attributes with the same name, a browser keeps the first.
 */
export function readAttributes(tag: string): HtmlAttribute[] | null {
    let i = tag.charCodeAt(1) === SOLIDUS ? 2 : 1;
    if (tag.charCodeAt(0) !== LESS_THAN_SIGN || !isAsciiAlpha(tag.charCodeAt(i))) return null;

    const attributes: HtmlAttribute[] = [];
    let attribute: HtmlAttribute | undefined;
    let valueStart = 0;
    for (let state = TAG_NAME; i < tag.length; i++) {
        const next = nextTagState(state, tag.charCodeAt(i));
        if (next !== state && attribute) {
            // A name or a value ends here.
            if (state === ATTRIBUTE_NAME) {
                attribute.name = toAsciiLowerCase(tag.slice(attribute.start, i));
                attribute.end = i;
            } else if (
                state === ATTRIBUTE_VALUE_DOUBLE_QUOTED ||
                state === ATTRIBUTE_VALUE_SINGLE_QUOTED
            ) {
                attribute.value = tag.slice(valueStart, i);
                attribute.end = i + 1;
            } else if (state === ATTRIBUTE_VALUE_UNQUOTED) {
                attribute.value = tag.slice(valueStart, i);
                attribute.end = i;
            }
        }
        if (next === TAG_END) return i === tag.length - 1 ? attributes : null;
        if (next !== state) {
            // A name, an `=` or a value starts here.
            if (next === ATTRIBUTE_NAME) {
                attribute = { name: '', value: '', start: i, end: i };
                attributes.push(attribute);
            } else if (next === BEFORE_ATTRIBUTE_VALUE && attribute) {
                attribute.end = i + 1;
            } else if (
                next === ATTRIBUTE_VALUE_DOUBLE_QUOTED ||
                next === ATTRIBUTE_VALUE_SINGLE_QUOTED
            ) {
                valueStart = i + 1;
            } else if (next === ATTRIBUTE_VALUE_UNQUOTED) {
                valueStart = i;
            }
        }
        state = next;
    }
    return null;
}

/** Where a comment whose text starts at `from`, after its `<!--`, ends; -1 if it does not. */
function commentEnd(html: string, from: number): number {
    if (html.charCodeAt(from) === GREATER_THAN_SIGN) return from + 1; // <!-->
    if (html.startsWith('->', from)) return from + 2; // <!--->
    COMMENT_END.lastIndex = from;
    const end = COMMENT_END.exec(html);
    return end ? end.index + end[0].length : -1;
}

/** Whether the end tag of `name`, `</name` and a space, `/` or `>`, starts at `at`. */
function isEndTagOf(html: string, at: number, name: string): boolean {
    const nameStart = at + 2;
    const after = html.charCodeAt(nameStart + name.length);
    return (
        html.charCodeAt(at + 1) === SOLIDUS &&
        toAsciiLowerCase(html.slice(nameStart, nameStart + name.length)) === name &&
        (isWhitespace(after) || after === SOLIDUS || after === GREATER_THAN_SIGN)
    );
}

/** The tokens of `html` one after the other, whatever they are in. See `tokenizeHtml`. */
function readTokens(html: string): HtmlToken[] {
    const tokens: HtmlToken[] = [];
    let textStart = 0;

    const add = (token: HtmlToken) => {
        if (token.start > textStart) {
            tokens.push({ type: 'text', start: textStart, end: token.start });
        }
        tokens.push(token);
        textStart = token.end;
    };
    const keepRest = (start: number) => {
        if (start < html.length) add({ type: 'other', start, end: html.length });
        return tokens;
    };

    let i = 0;
    for (;;) {
        const lt = html.indexOf('<', i);
        if (lt < 0) break;
        const next = html.charCodeAt(lt + 1);

        if (isAsciiAlpha(next) || (next === SOLIDUS && isAsciiAlpha(html.charCodeAt(lt + 2)))) {
            const isEndTag = next === SOLIDUS;
            const nameStart = lt + (isEndTag ? 2 : 1);
            const tag = scanTag(html, nameStart);
            if (!tag) return keepRest(lt);
            const name = toAsciiLowerCase(html.slice(nameStart, tag.nameEnd));
            i = tag.end;
            if (isEndTag) {
                add({ type: 'endTag', start: lt, end: i, name });
                continue;
            }
            add({ type: 'startTag', start: lt, end: i, name, selfClosing: tag.selfClosing });
            // What follows is all text, or is read by rules that the first tag in it decides.
            if (name === 'plaintext' || name === 'template') return keepRest(i);
            if (RAW_TEXT_ELEMENTS.has(name)) {
                // Read as text or as markup, the content ends at the same end tag if it has no
                // other `<`. That end tag is read as any other.
                const endTag = html.indexOf('<', i);
                if (endTag < 0 || !isEndTagOf(html, endTag, name)) return keepRest(i);
                if (endTag > i) add({ type: 'other', start: i, end: endTag });
                i = endTag;
            }
            continue;
        }

        let end: number;
        if (next === EXCLAMATION_MARK && html.startsWith('--', lt + 2)) {
            end = commentEnd(html, lt + 4);
        } else if (next === EXCLAMATION_MARK && html.startsWith('[CDATA[', lt + 2)) {
            // A CDATA section, which ends at `]]>`, inside <svg> and <math>; elsewhere a comment,
            // which ends at the first `>`.
            const asComment = html.indexOf('>', lt + 2);
            const asCdata = html.indexOf(']]>', lt + 9);
            end = asCdata >= 0 && asComment === asCdata + 2 ? asComment + 1 : -1;
        } else if (
            next === EXCLAMATION_MARK ||
            next === QUESTION_MARK ||
            (next === SOLIDUS && lt + 2 < html.length)
        ) {
            // A doctype, `</>` (which is dropped), or a comment that ends at the first `>`.
            const close = html.indexOf('>', lt + 2);
            end = close < 0 ? -1 : close + 1;
        } else {
            // Any other `<` is text, as is `</` at the end.
            i = lt + 1;
            continue;
        }
        if (end < 0) return keepRest(lt);
        add({ type: 'other', start: lt, end });
        i = end;
    }

    if (textStart < html.length) tokens.push({ type: 'text', start: textStart, end: html.length });
    return tokens;
}

/**
 * The index of the token that ends the `<svg>` or `<math>` at `open`, or -1 when a browser may end
 * it elsewhere: at an HTML tag, at an end tag out of order, or never.
 */
function foreignElementEnd(tokens: HtmlToken[], open: number): number {
    const openNames: string[] = [];
    for (let i = open; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.type === 'startTag') {
            if (HTML_ONLY_ELEMENTS.has(token.name)) return -1;
            if (INTEGRATION_POINTS.has(openNames[openNames.length - 1])) return -1;
            if (!token.selfClosing) openNames.push(token.name);
        } else if (token.type === 'endTag' && openNames.pop() !== token.name) {
            return -1;
        }
        if (openNames.length === 0) return i;
    }
    return -1;
}

/**
 * Splits HTML into tags, text and the rest as a browser reads it in an element such as a
 * `<div>`, in time linear in its length.
 *
 * How a browser reads some HTML depends on where it stands: the content of `<style>`,
 * `<textarea>` and the like is text in HTML but markup inside `<svg>`, and `<![CDATA[` starts
 * text inside `<svg>` but a comment elsewhere. Such content is an `other` token when every
 * reading ends it at the same place.
 *
 * An `<svg>` or `<math>` is a single `other` token too, with all that is in it. An HTML element
 * put in one would end it for the browser, which would then read what follows by other rules,
 * and could find a script where there was none.
 *
 * Where readings could differ, where it is not plain that an `<svg>` or `<math>` ends, and where
 * the input ends inside a tag or a comment, the rest of the input is a single `other` token.
 */
export function tokenizeHtml(html: string): HtmlToken[] {
    const tokens = readTokens(html);
    const result: HtmlToken[] = [];
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.type !== 'startTag' || (token.name !== 'svg' && token.name !== 'math')) {
            result.push(token);
            continue;
        }
        const close = foreignElementEnd(tokens, i);
        if (close < 0) {
            result.push({ type: 'other', start: token.start, end: html.length });
            break;
        }
        result.push({ type: 'other', start: token.start, end: tokens[close].end });
        i = close;
    }
    return result;
}

/**
 * A start tag that a browser reads with exactly these attributes. Each is written as
 * `name="value"`, its value as written in HTML but with `"` as `&quot;`: references mean the same
 * in double quotes, and an attribute can no longer join the one before it or after it, as `a`
 * and `="b"` or `a=` and `b` do when written one after the other.
 */
export function writeStartTag(
    name: string,
    attributes: Pick<HtmlAttribute, 'name' | 'value'>[],
): string {
    const written = attributes.map(
        (attribute) => ` ${attribute.name}="${attribute.value.replace(/"/g, '&quot;')}"`,
    );
    return `<${name}${written.join('')}>`;
}

const HEADING = /^h[1-6]$/;

function isEndTag(token: HtmlToken | undefined, name: string): boolean {
    return token?.type === 'endTag' && token.name === name;
}

/**
 * Rewrites each heading, from `<h1>` to `<h6>` up to the first end tag of its level, with the
 * level and attributes that `rewrite` gives, and keeps its content as written. Headings inside a
 * heading are kept as they are, as are headings without an end tag. Linear in the length of
 * `html`.
 */
export function rewriteHeadings(
    html: string,
    rewrite: (heading: HtmlHeading) => {
        level: number;
        attributes: Pick<HtmlAttribute, 'name' | 'value'>[];
    },
): string {
    const tokens = tokenizeHtml(html);
    const result: string[] = [];
    let done = 0;
    // Levels with no end tag in the rest of the HTML, so that each is looked for once.
    const unclosed = new Set<string>();
    for (let open = 0; open < tokens.length; open++) {
        const start = tokens[open];
        if (start.type !== 'startTag' || !HEADING.test(start.name) || unclosed.has(start.name)) {
            continue;
        }
        let close = open + 1;
        while (close < tokens.length && !isEndTag(tokens[close], start.name)) close++;
        if (close === tokens.length) {
            unclosed.add(start.name);
            continue;
        }

        const content = html.slice(start.end, tokens[close].start);
        const heading = rewrite({
            level: Number(start.name.slice(1)),
            attributes: readAttributes(html.slice(start.start, start.end)) ?? [],
            content,
        });
        const name = `h${heading.level}`;
        result.push(
            html.slice(done, start.start),
            writeStartTag(name, heading.attributes),
            content,
            `</${name}>`,
        );
        done = tokens[close].end;
        open = close;
    }
    result.push(html.slice(done));
    return result.join('');
}
