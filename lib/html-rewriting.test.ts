import { fc, test as property } from '@fast-check/vitest';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

import { prepareArticleHtml } from '@/components/articles/article-content';
import { prepareEditorialContent } from '@/components/editorial/editorial-content';
import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';
import { renderCodeBlocks } from '@/lib/render-code-blocks';
import { renderLatex } from '@/lib/render-latex';
import { keepPunctuationWithFormulas } from '@/lib/theory';

/*
 * What the site does to HTML must not bring to life what a browser drops, hides or reads as text
 * in it: a cell outside a table, or an image in a comment, an attribute or a style sheet. Finding
 * tags as a browser does is not enough for that: a tag that is added or taken away can change how
 * a browser reads everything after it.
 *
 * jsdom reads pages as browsers do. happy-dom, which the other tests use, does not.
 */

const { window } = new JSDOM();

/** The handlers in HTML that a browser wrote out. It quotes attributes; `onclick=h1` is text. */
const handlersIn = (written: string) =>
    Array.from(written.matchAll(/ on[a-z]+="(h\d*)"/g), (match) => match[1]);

/** The handlers a browser finds in HTML that React puts in a page. */
function insertedHandlers(html: string): string[] {
    const element = window.document.createElement('div');
    element.innerHTML = html;
    return handlersIn(element.innerHTML);
}

/** The handlers a browser finds in HTML that comes in a page from the server. */
function sentHandlers(html: string): string[] {
    const page = new window.DOMParser().parseFromString(
        `<!DOCTYPE html><html><body><main><div>${html}</div></main><footer>f</footer></body></html>`,
        'text/html',
    );
    return handlersIn(page.documentElement.outerHTML);
}

/** Each function, with HTML that it changes. `HANDLER` becomes a name of its own. */
const REWRITES: Record<string, { rewrite: (html: string) => string; changes: string[] }> = {
    renderLatex: {
        rewrite: (html) => renderLatex(html, 'Copy'),
        changes: ['$x$', '$$y$$'],
    },
    renderCodeBlocks: {
        rewrite: (html) => renderCodeBlocks(html),
        changes: ['<pre><code>', '</code></pre>', '<pre><code>x</code></pre>'],
    },
    normalizeAuthoredHtmlAnchorTargets: {
        rewrite: normalizeAuthoredHtmlAnchorTargets,
        changes: ['<a id="x" href="#x"></a>', '<a id="x" href="#x"/> </a>'],
    },
    keepPunctuationWithFormulas: {
        rewrite: keepPunctuationWithFormulas,
        changes: ['($x$),', '$y$.'],
    },
    prepareArticleHtml: {
        rewrite: (html) => prepareArticleHtml(html).html,
        changes: [
            '<h2>',
            '</h2>',
            '<h2 title="><img onerror=HANDLER>"/>',
            '<img src="https://example.org/a.png" alt="><img onerror=HANDLER>"/>',
        ],
    },
    prepareEditorialContent: {
        rewrite: (html) => prepareEditorialContent(html).html,
        changes: ['<h2>', '</h2>', '<h2 title="><img onerror=HANDLER>"/>'],
    },
};

/** Tags that change how a browser reads what follows. */
const CONTEXTS = (
    '<table> <tr> <td> </td> </table> <svg> <svg> </svg> <math> <math> </math> <mi> <g> <desc> ' +
    '<foreignObject> <p> </p> <b> </b> <a> </a> <form> </form> <select> </select> <template> <col>'
).split(' ');

/** Handlers where they do nothing, or only in some places. */
const HANDLERS = [
    '<td onclick=HANDLER>',
    '<form onsubmit=HANDLER>',
    '<img onerror=HANDLER>',
    '<b title="><img onerror=HANDLER>">',
    '<!--<img onerror=HANDLER>-->',
    '<style><img onerror=HANDLER></style>',
    '<style><!--</style><img onerror=HANDLER>--></style>',
    '<![CDATA[><img onerror=HANDLER>]]>',
];

describe('what the site does to HTML brings nothing in it to life', () => {
    it.each([
        ['renderLatex', '<p title="a>$x$" lang="<img onerror=h>">'],
        ['renderLatex', '<svg>$x$<style><!--</style><img onerror=h>--></style></svg>'],
        ['renderLatex', '<math>$$x$$<![CDATA[><img onerror=h>]]></math>'],
        ['renderLatex', '<template>$x$<col><img onerror=h></template>'],
        ['keepPunctuationWithFormulas', '<p title="($x$)," lang="<img onerror=h>">'],
        ['keepPunctuationWithFormulas', '<svg>($x$),<![CDATA[><img onerror=h>]]></svg>'],
        [
            'normalizeAuthoredHtmlAnchorTargets',
            '<a id="x" href="#x" lang="></a>" dir="<img onerror=h>"></a>',
        ],
        [
            'normalizeAuthoredHtmlAnchorTargets',
            '<a><svg><a id="x" href="#x"/></a><style><img onerror=h></style>',
        ],
        ['renderCodeBlocks', '<p title="<pre><code>x</code></pre>" lang="<img onerror=h>">'],
        [
            'renderCodeBlocks',
            '<table><tr><td><pre><code></td></tr></table>x</code></pre><td onclick=h>',
        ],
        ['prepareArticleHtml', '<h2 title="a><img onerror=h>">x</h2>'],
        ['prepareArticleHtml', '<img src="https://example.org/a.png" title="a><img onerror=h>">'],
        ['prepareEditorialContent', '<h2 title="a><img onerror=h>">x</h2>'],
    ])('%s: %s', (name, html) => {
        const rewritten = REWRITES[name].rewrite(html);

        expect([...insertedHandlers(html), ...sentHandlers(html)]).toEqual([]);
        expect([...insertedHandlers(rewritten), ...sentHandlers(rewritten)]).toEqual([]);
    });

    for (const [name, { rewrite, changes }] of Object.entries(REWRITES)) {
        const htmlArbitrary = fc
            .array(
                fc.oneof(
                    fc.constantFrom(...changes),
                    fc.constantFrom(...CONTEXTS),
                    fc.constantFrom(...HANDLERS),
                ),
                { minLength: 2, maxLength: 10, size: 'max' },
            )
            .map((parts) => parts.map((part, i) => part.replace('HANDLER', `h${i}`)).join(''));

        property.prop([htmlArbitrary], { numRuns: 5000 })(`${name}: any HTML`, (html) => {
            const before = insertedHandlers(html);
            const after = insertedHandlers(rewrite(html));

            expect(after.filter((handler) => !before.includes(handler))).toEqual([]);
        });
    }
});
