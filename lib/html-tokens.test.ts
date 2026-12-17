import { describe, expect, it } from 'vitest';

import { readAttributes, rewriteHeadings, tokenizeHtml, writeStartTag } from '@/lib/html-tokens';

/** Each token as its type and the HTML it covers, with the name of tags. */
function pieces(html: string): string[] {
    return tokenizeHtml(html).map((token) => {
        const source = html.slice(token.start, token.end);
        if (token.type === 'startTag') {
            return `start ${token.name}${token.selfClosing ? '/' : ''}: ${source}`;
        }
        if (token.type === 'endTag') return `end ${token.name}: ${source}`;
        return `${token.type}: ${source}`;
    });
}

describe('tokenizeHtml', () => {
    it('ends a tag at the first `>` outside a quoted value', () => {
        expect(pieces(`a<p title="x>y" data-x='1>0' class=z>b</P >c`)).toEqual([
            'text: a',
            `start p: <p title="x>y" data-x='1>0' class=z>`,
            'text: b',
            'end p: </P >',
            'text: c',
        ]);
    });

    it('opens a quoted value only right after `=`', () => {
        expect(pieces('<p a"b>c">')).toEqual(['start p: <p a"b>', 'text: c">']);
        expect(pieces('<p a=b"c>d">')).toEqual(['start p: <p a=b"c>', 'text: d">']);
        expect(pieces('<p ="x>y">')).toEqual(['start p: <p ="x>', 'text: y">']);
        expect(pieces('<p a = "x>y">')).toEqual(['start p: <p a = "x>y">']);
        expect(pieces('<p a="x"b="y>z">')).toEqual(['start p: <p a="x"b="y>z">']);
    });

    it('marks tags that end with `/>`', () => {
        expect(pieces('<br/><img src="a.png" /><a href=/x/>')).toEqual([
            'start br/: <br/>',
            'start img/: <img src="a.png" />',
            'start a: <a href=/x/>',
        ]);
    });

    it('reads comments, doctypes and other declarations to where a browser ends them', () => {
        expect(
            pieces('<!-- a > b --><!--><!---><!-- c --!>d<!DOCTYPE html><?xml x?></ x></>e'),
        ).toEqual([
            'other: <!-- a > b -->',
            'other: <!-->',
            'other: <!--->',
            'other: <!-- c --!>',
            'text: d',
            'other: <!DOCTYPE html>',
            'other: <?xml x?>',
            'other: </ x>',
            'other: </>',
            'text: e',
        ]);
    });

    it('keeps a `<` that starts no tag in the text', () => {
        expect(pieces('a < b, 1<2 and <')).toEqual(['text: a < b, 1<2 and <']);
        expect(pieces('x</')).toEqual(['text: x</']);
    });

    it('reads the content of raw text elements as one piece', () => {
        expect(pieces('<style>p > a { color: red }</style>x<TEXTAREA>$a$</textarea >')).toEqual([
            'start style: <style>',
            'other: p > a { color: red }',
            'end style: </style>',
            'text: x',
            'start textarea: <TEXTAREA>',
            'other: $a$',
            'end textarea: </textarea >',
        ]);
    });

    it('keeps the rest as it is where readings of the HTML could differ', () => {
        // Inside <svg>, <style> holds markup and `<![CDATA[` starts text.
        expect(pieces('<style><b title="</style>">x')).toEqual([
            'start style: <style>',
            'other: <b title="</style>">x',
        ]);
        expect(pieces('<![CDATA[x]]>y<![CDATA[a>b]]>z')).toEqual([
            'other: <![CDATA[x]]>',
            'text: y',
            'other: <![CDATA[a>b]]>z',
        ]);
        for (const name of ['plaintext', 'template']) {
            expect(pieces(`a<${name}><b>`)).toEqual([
                'text: a',
                `start ${name}: <${name}>`,
                'other: <b>',
            ]);
        }
    });

    it('keeps <svg> and <math> whole', () => {
        const svg =
            '<svg viewBox="0 0 9 9"><title>t</title><style>a > b {}</style>' +
            '<g><path d="M0 0"/><text x="1">$x$</text></g><svg></svg></svg>';

        expect(pieces(`a${svg}b<MATH><mi>x</mi></math ><svg/>c`)).toEqual([
            'text: a',
            `other: ${svg}`,
            'text: b',
            'other: <MATH><mi>x</mi></math >',
            'other: <svg/>',
            'text: c',
        ]);
    });

    it('keeps the rest where a browser may end <svg> or <math> elsewhere', () => {
        for (const rest of [
            '<svg><p>x</p></svg>y', // HTML ends it
            '<svg><title><g></g></title></svg>y', // read as HTML in a title
            '<math><mi><mglyph/></mi></math>y',
            '<svg></g></svg>y', // out of order
            '<svg><g></svg>y',
            '<svg><style><b title="</style>"></svg>y',
            '<svg>y', // no end
        ]) {
            expect(pieces(`a${rest}`)).toEqual(['text: a', `other: ${rest}`]);
        }
    });

    it('reads many <svg> in linear time', () => {
        for (const html of ['<svg>'.repeat(50_000), '<svg><g></g></svg>'.repeat(20_000)]) {
            const started = performance.now();
            const tokens = tokenizeHtml(html);

            expect(performance.now() - started).toBeLessThan(1000);
            expect(tokens.every((token) => token.type === 'other')).toBe(true);
        }
    });

    it('keeps an unfinished tag or comment and the rest as it is', () => {
        expect(pieces('a<p title="b>c')).toEqual(['text: a', 'other: <p title="b>c']);
        expect(pieces('a<!-- b')).toEqual(['text: a', 'other: <!-- b']);
        expect(pieces('a<style>b')).toEqual(['text: a', 'start style: <style>', 'other: b']);
    });
});

describe('readAttributes', () => {
    /** Each attribute's name, value and how it is written. */
    function attributes(tag: string): string[][] | null {
        return (
            readAttributes(tag)?.map(({ name, value, start, end }) => [
                name,
                value,
                tag.slice(start, end),
            ]) ?? null
        );
    }

    it('reads names, values and where each attribute is written', () => {
        expect(attributes(`<a ID="x>y" href='#x' data-a=b"c checked e = f>`)).toEqual([
            ['id', 'x>y', 'ID="x>y"'],
            ['href', '#x', "href='#x'"],
            ['data-a', 'b"c', 'data-a=b"c'],
            ['checked', '', 'checked'],
            ['e', 'f', 'e = f'],
        ]);
        expect(attributes('</a x=1>')).toEqual([['x', '1', 'x=1']]);
    });

    it('reads malformed attributes as a browser does', () => {
        expect(attributes('<a ="x" b/="c" d= e=>')).toEqual([
            ['="x"', '', '="x"'],
            ['b', '', 'b'],
            ['="c"', '', '="c"'],
            ['d', 'e=', 'd= e='],
        ]);
        expect(attributes('<a href=>')).toEqual([['href', '', 'href=']]);
    });

    it('reads one whole tag only', () => {
        expect(attributes('<a title="x>')).toBeNull();
        expect(attributes('<a> ')).toBeNull();
        expect(attributes('a b="c">')).toBeNull();
    });
});

describe('writeStartTag', () => {
    it('writes attributes that a browser reads back the same', () => {
        const read = readAttributes(`<a b ="c" d=e"f g='h"i' j/="k" l=>`) ?? [];

        const tag = writeStartTag('a', read);

        expect(tag).toBe('<a b="c" d="e&quot;f" g="h&quot;i" j="" ="k"="" l="">');
        const pairs = ({ name, value }: { name: string; value: string }) => [name, value];
        expect(
            readAttributes(tag)?.map(({ name, value }) => [name, value.replaceAll('&quot;', '"')]),
        ).toEqual(read.map(pairs));
    });
});

describe('rewriteHeadings', () => {
    const demote = (html: string) =>
        rewriteHeadings(html, ({ level, attributes }) => ({ level: level + 1, attributes }));

    it('rewrites each heading up to the first end tag of its level', () => {
        expect(demote(`<h1 class=a>A <h2>B</h2></h1><h2 title='x > y'>C</H2 >`)).toBe(
            '<h2 class="a">A <h2>B</h2></h2><h3 title="x > y">C</h3>',
        );
    });

    it('keeps headings in attribute values, in comments and without an end tag as they are', () => {
        const html = '<p title="<h1>a</h1>">b</p><!-- <h1>c</h1> --><h2>d';

        expect(demote(html)).toBe(html);
    });

    it('reads many headings without an end tag in linear time', () => {
        const unclosed = '<h2>'.repeat(50_000);

        const started = performance.now();
        const result = demote(`${unclosed}<h3>x</h3>`);

        expect(performance.now() - started).toBeLessThan(1000);
        expect(result).toBe(`${unclosed}<h4>x</h4>`);
    });
});
