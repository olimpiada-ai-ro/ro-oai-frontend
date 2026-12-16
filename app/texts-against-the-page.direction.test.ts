// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

const English = 'How cold is the fridge?';
const Arabic = 'كم درجة حرارة الثلاجة؟';

/** Draws a page that runs one way, and gives the style of the element called `it`. */
function styleOnPage(page: 'ltr' | 'rtl', html: string) {
    document.documentElement.dir = page;
    document.body.innerHTML = html;
    return getComputedStyle(document.getElementById('it')!);
}

/** On which side, or in the middle, the lines of the element begin. */
function sideOnPage(page: 'ltr' | 'rtl', html: string) {
    const { textAlign, direction } = styleOnPage(page, html);
    if (textAlign !== 'start' && textAlign !== '') return textAlign;
    return direction === 'rtl' ? 'right' : 'left';
}

describe('a text that runs against the page', () => {
    beforeAll(() => {
        const style = document.createElement('style');
        // Tailwind's own rules come from the build, before the rest.
        style.textContent = `
            * { box-sizing: border-box }
            .text-center { text-align: center }
            .text-start { text-align: start }
            ${readFileSync('app/globals.css', 'utf8')}`;
        document.head.append(style);
    });
    afterEach(() => {
        document.body.innerHTML = '';
        document.documentElement.removeAttribute('dir');
    });
    afterAll(() => {
        document.head.innerHTML = '';
    });

    it('begins on the same side as the others', () => {
        expect(sideOnPage('ltr', `<h2 id="it" dir="rtl">${Arabic}</h2>`)).toBe('left');
        expect(sideOnPage('rtl', `<h2 id="it" dir="ltr">${English}</h2>`)).toBe('right');
    });

    it.each(['ltr', 'rtl'] as const)('stays in the middle where its box says so (%s)', (page) => {
        for (const dir of ['ltr', 'rtl'] as const) {
            const title = `<h2 id="it" class="text-center" dir="${dir}">${Arabic}</h2>`;
            expect(sideOnPage(page, title), dir).toBe('center');
        }
    });

    it('goes to its own side when it is a whole document', () => {
        expect(
            sideOnPage('ltr', `<article id="it" class="text-start" dir="rtl">${Arabic}</article>`),
        ).toBe('right');
        expect(
            sideOnPage('rtl', `<article id="it" class="text-start" dir="ltr">${English}</article>`),
        ).toBe('left');
    });

    it('goes to its own side where the author of a document marked it', () => {
        const quote = (dir: string, marked: string, text: string) =>
            `<article class="themed-html text-start" dir="${dir}"><p id="it" dir="${marked}">${text}</p></article>`;
        for (const page of ['ltr', 'rtl'] as const) {
            expect(sideOnPage(page, quote('ltr', 'rtl', Arabic)), page).toBe('right');
            expect(sideOnPage(page, quote('rtl', 'ltr', English)), page).toBe('left');
        }
    });

    it('goes to its own side while it is typed', () => {
        expect(sideOnPage('ltr', `<textarea id="it" dir="rtl">${Arabic}</textarea>`)).toBe('right');
    });

    // Chrome puts the dots after the last word, beyond the edge the text is aligned to: without
    // room there they are cut off too, and the text seems to end.
    it.each([
        ['rtl', 'ltr', English],
        // The browser finds out which way this one runs.
        ['rtl', 'auto', English],
        ['ltr', 'rtl', Arabic],
    ] as const)('keeps room for its dots on a page %s, marked %s', (page, dir, text) => {
        const { boxSizing, marginInlineEnd, paddingInlineEnd } = styleOnPage(
            page,
            `<p id="it" class="mt-2 line-clamp-2" dir="${dir}">${text}</p>`,
        );
        // Outside its box, and with the box no narrower for it: its lines stay as they were.
        expect({ boxSizing, marginInlineEnd, paddingInlineEnd }).toEqual({
            boxSizing: 'content-box',
            marginInlineEnd: '-16px',
            paddingInlineEnd: '16px',
        });
    });

    it.each([
        ['one that runs as the page does', 'rtl', 'class="line-clamp-2" dir="rtl"'],
        ['one that runs as the page does', 'ltr', 'class="line-clamp-2" dir="ltr"'],
        ['a name the browser is to judge', 'ltr', 'class="line-clamp-2" dir="auto"'],
        ['a whole text', 'rtl', 'dir="ltr"'],
    ] as const)('adds no room to %s (%s)', (_, page, attributes) => {
        const { marginInlineEnd, paddingInlineEnd } = styleOnPage(
            page,
            `<p id="it" ${attributes}>${English}</p>`,
        );
        expect({ marginInlineEnd, paddingInlineEnd }).toEqual({
            marginInlineEnd: '0px',
            paddingInlineEnd: '0px',
        });
    });
});
