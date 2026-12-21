import { readAttributes, tokenizeHtml, writeStartTag, type HtmlAttribute } from '@/lib/html-tokens';
import { isValidLocale } from '@/lib/i18n-config';
import { PRACTICE_SITE_URL } from '@/lib/sister-sites';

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

/** Unnamed anchors that only target their own id should stay out of the tab order. */
function anchorTarget(attributes: HtmlAttribute[]): string | null {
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

// Unprefixed study links in old lessons and problem statements redirect even English
// readers to Romanian. Keep explicit editions, other sites and file downloads intact.
function localizedStudyLink(attributes: HtmlAttribute[], locale: string): string | null {
    const href = attributes.find(({ name }) => name === 'href');
    if (!href) return null;
    const origin = href.value.startsWith(PRACTICE_SITE_URL) ? PRACTICE_SITE_URL.slice(0, -1) : '';
    const path = href.value.slice(origin.length);
    if (!/^\/(?:problems(?:\/\d+)?|roadmap(?:\/[a-z0-9-]+)?)(?:[?#]|$)/.test(path)) return null;

    href.value = `${origin}/${locale}${path}`;
    return writeStartTag('a', attributes);
}

/**
 * Backend-authored Markdown currently emits empty, self-linking anchors before headings.
 * They are useful hash targets, but their href makes every empty anchor an unnamed stop in
 * the keyboard tab order. Keep the anchor and its id so deep links remain stable, while
 * removing only the interactive attributes from genuine self-target markers.
 */
export function normalizeAuthoredHtmlAnchorTargets(html: string, locale?: string): string {
    if (!/<a/i.test(html)) return html;
    const language = locale && isValidLocale(locale) ? locale : undefined;

    // Anchors and their attributes are read as a browser reads them, so that one is never taken
    // from an attribute value or a comment, and are written back so that it reads them the same.
    const tokens = tokenizeHtml(html);
    const result: string[] = [];
    let done = 0;
    for (let open = 0; open < tokens.length; open++) {
        const openTag = tokens[open];
        if (openTag.type !== 'startTag' || openTag.name !== 'a') continue;
        const attributes = readAttributes(html.slice(openTag.start, openTag.end));
        if (!attributes) continue;

        const link = language && localizedStudyLink(attributes, language);
        if (link) {
            result.push(html.slice(done, openTag.start), link);
            done = openTag.end;
            continue;
        }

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

        const target = anchorTarget(attributes);
        if (target === null) continue;
        result.push(html.slice(done, openTag.start), target);
        done = closeTag.end;
        open = close;
    }
    result.push(html.slice(done));
    return result.join('');
}
