import { readAttributes, tokenizeHtml, writeStartTag, type HtmlAttribute } from '@/lib/html-tokens';

/** What an empty anchor may hold: whitespace and non-breaking spaces. */
const EMPTY_ANCHOR_CONTENT = /^(?:\s|&nbsp;|&#160;|&#x0*a0;)*$/i;

function referencesOwnId(href: string, id: string): boolean {
    if (!href.startsWith('#')) return false;

    const fragment = href.slice(1);
    if (fragment === id) return true;

    try {
        return decodeURIComponent(fragment) === id;
    } catch {
        return false;
    }
}

/**
 * The anchor, `tag` being its start tag, without its link and out of the tab order; null if it
 * does not link to its own id, or has a name.
 */
function anchorTarget(tag: string): string | null {
    const attributes = readAttributes(tag);
    if (!attributes) return null;
    // Of attributes with the same name, a browser keeps the first.
    const valueOf = (name: string) =>
        attributes.find((attribute) => attribute.name === name)?.value ?? null;

    const id = valueOf('id');
    const href = valueOf('href');
    const accessibleName = valueOf('aria-label') ?? valueOf('title');
    if (!id || !href || accessibleName || !referencesOwnId(href, id)) return null;

    const kept = attributes.filter(({ name }) => name !== 'href' && name !== 'tabindex');
    const added: Pick<HtmlAttribute, 'name' | 'value'>[] = [{ name: 'tabindex', value: '-1' }];
    if (!valueOf('aria-hidden')) added.push({ name: 'aria-hidden', value: 'true' });
    return `${writeStartTag('a', [...kept, ...added])}</a>`;
}

/**
 * Backend-authored Markdown currently emits empty, self-linking anchors before headings.
 * They are useful hash targets, but their href makes every empty anchor an unnamed stop in
 * the keyboard tab order. Keep the anchor and its id so deep links remain stable, while
 * removing only the interactive attributes from genuine self-target markers.
 */
export function normalizeAuthoredHtmlAnchorTargets(html: string): string {
    if (!html.includes('<a')) return html;

    // Anchors and their attributes are read as a browser reads them, so that one is never taken
    // from an attribute value or a comment, and are written back so that it reads them the same.
    const tokens = tokenizeHtml(html);
    const result: string[] = [];
    let done = 0;
    for (let open = 0; open < tokens.length; open++) {
        const openTag = tokens[open];
        if (openTag.type !== 'startTag' || openTag.name !== 'a') continue;

        let close = open + 1;
        const content = tokens[close];
        if (
            content?.type === 'text' &&
            EMPTY_ANCHOR_CONTENT.test(html.slice(content.start, content.end))
        ) {
            close++;
        }
        const closeTag = tokens[close];
        if (closeTag?.type !== 'endTag' || closeTag.name !== 'a') continue;

        const target = anchorTarget(html.slice(openTag.start, openTag.end));
        if (target === null) continue;
        result.push(html.slice(done, openTag.start), target);
        done = closeTag.end;
        open = close;
    }
    result.push(html.slice(done));
    return result.join('');
}
