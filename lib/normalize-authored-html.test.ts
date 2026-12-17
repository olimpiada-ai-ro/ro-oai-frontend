import { describe, expect, it } from 'vitest';

import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';

describe('normalizeAuthoredHtmlAnchorTargets', () => {
    it('keeps the id target but removes empty self-links from the tab order', () => {
        const result = normalizeAuthoredHtmlAnchorTargets(
            '<h2><a href="#section-one" id="section-one"></a>Section one</h2>',
        );

        document.body.innerHTML = result;
        const target = document.getElementById('section-one');

        expect(target).not.toBeNull();
        expect(target?.tagName).toBe('A');
        expect(target?.hasAttribute('href')).toBe(false);
        expect(target?.getAttribute('aria-hidden')).toBe('true');
        expect(target?.tabIndex).toBe(-1);
    });

    it('supports encoded fragments and alternate attribute quoting', () => {
        const result = normalizeAuthoredHtmlAnchorTargets(
            "<a class='anchor' id='section one' tabindex='0' href='#section%20one'>&nbsp;</a>",
        );

        document.body.innerHTML = result;
        const target = document.getElementById('section one');

        expect(target).not.toBeNull();
        expect(target?.className).toBe('anchor');
        expect(target?.hasAttribute('href')).toBe(false);
        expect(target?.getAttribute('tabindex')).toBe('-1');
    });

    it('does not alter real links or empty links that target a different id', () => {
        const html =
            '<a href="#section" id="section">Section</a>' + '<a href="#other" id="section"></a>';

        expect(normalizeAuthoredHtmlAnchorTargets(html)).toBe(html);
    });

    it('keeps the other attributes, in double quotes', () => {
        expect(
            normalizeAuthoredHtmlAnchorTargets(
                `<h2><a data-note='1 > 0' id=x class="anchor" href="#x"> </a>X</h2>`,
            ),
        ).toBe(
            `<h2><a data-note="1 > 0" id="x" class="anchor" tabindex="-1" aria-hidden="true"></a>X</h2>`,
        );
    });

    it('leaves anchors written in attribute values and comments as they are', () => {
        const html =
            `<p title='<a id="x" href="#x"></a>'>Text</p>` + '<!-- <a id="y" href="#y"></a> -->';

        expect(normalizeAuthoredHtmlAnchorTargets(html)).toBe(html);
    });

    it('reads attributes as a browser does', () => {
        // The old patterns ended this tag inside its title, so that the image became an element,
        // and found an href inside another attribute's value.
        const titled =
            '<a id="x" href="#x" title="></a>" data-note="<img src=x onerror=alert(1)>"></a>';
        const noLink = '<a id="x" data-note=" href=#x"></a>';

        expect(normalizeAuthoredHtmlAnchorTargets(titled)).toBe(titled);
        expect(normalizeAuthoredHtmlAnchorTargets(noLink)).toBe(noLink);
        document.body.innerHTML = normalizeAuthoredHtmlAnchorTargets(titled);
        expect(document.querySelector('img')).toBeNull();
    });

    it('writes malformed attributes back as a browser reads them', () => {
        // Written as they were, `b` would take `="c"` as its value, and `d=` the tabindex.
        expect(normalizeAuthoredHtmlAnchorTargets('<a id="x" href="#x" b/="c"></a>')).toBe(
            '<a id="x" b="" ="c"="" tabindex="-1" aria-hidden="true"></a>',
        );
        expect(normalizeAuthoredHtmlAnchorTargets('<a id="x" href="#x" d=></a>')).toBe(
            '<a id="x" d="" tabindex="-1" aria-hidden="true"></a>',
        );
    });

    it('keeps an unfinished tag as it is, in linear time', () => {
        const unfinished = '<a '.repeat(100_000);

        const started = performance.now();
        const result = normalizeAuthoredHtmlAnchorTargets(`<a id="x" href="#x"></a>${unfinished}`);

        expect(performance.now() - started).toBeLessThan(1000);
        expect(result).toBe(`<a id="x" tabindex="-1" aria-hidden="true"></a>${unfinished}`);
    });
});
