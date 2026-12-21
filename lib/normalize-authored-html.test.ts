import { describe, expect, it } from 'vitest';

import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';

describe('normalizeAuthoredHtmlAnchorTargets', () => {
    it('keeps study links in the reader’s language with their queries and fragments', () => {
        const html =
            '<a href="https://platform.olimpiada-ai.ro/roadmap/programa#onia">Syllabus</a>' +
            '<a href="/problems?page=1&amp;size=20">Exercises</a>' +
            '<a href="https://platform.olimpiada-ai.ro/problems/3">Iris</a>' +
            '<a href="#section" id="section"></a>';
        const result = normalizeAuthoredHtmlAnchorTargets(html, 'en');
        expect(result).toBe(
            '<a href="https://platform.olimpiada-ai.ro/en/roadmap/programa#onia">Syllabus</a>' +
                '<a href="/en/problems?page=1&amp;size=20">Exercises</a>' +
                '<a href="https://platform.olimpiada-ai.ro/en/problems/3">Iris</a>' +
                '<a id="section" tabindex="-1" aria-hidden="true"></a>',
        );
        expect(normalizeAuthoredHtmlAnchorTargets(result, 'en')).toBe(result);
    });

    it('leaves explicit editions, external links, downloads and embedded examples untouched', () => {
        const html = [
            '<a href="/ro/roadmap/programa">RO</a>',
            '<a href="https://example.org/problems">Other catalog</a>',
            '<a href="https://platform.olimpiada-ai.ro.example.org/problems">Other site</a>',
            '<a href="/roadmap/notes.pdf">PDF</a>',
            '<a href="/problems/3/files">Files</a>',
            '<p title=\'<a href="/problems">\'>Example</p>',
            '<!-- <a href="/roadmap/programa"> -->',
        ].join('');
        expect(normalizeAuthoredHtmlAnchorTargets(html, 'en')).toBe(html);
        const link = '<a href="/problems">All</a>';
        expect(normalizeAuthoredHtmlAnchorTargets(link)).toBe(link);
        expect(normalizeAuthoredHtmlAnchorTargets(link, 'invalid')).toBe(link);
        expect(normalizeAuthoredHtmlAnchorTargets(link, 'de')).toBe(
            '<a href="/de/problems">All</a>',
        );
    });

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
