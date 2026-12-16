// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it } from 'vitest';

/** The styles the browser gives an element of the page, by its id. */
const styleOf = (id: string) => getComputedStyle(document.getElementById(id)!);

describe('the styles of an Arabic or Hebrew page', () => {
    beforeAll(() => {
        const style = document.createElement('style');
        // Tailwind's own classes come from the build, and CodeMirror's with the article editor.
        style.textContent = `.flex-row { flex-direction: row }
            .cm-search [name='close'] { right: 4px }
            ${readFileSync('app/globals.css', 'utf8')}`;
        document.head.append(style);
        document.documentElement.dir = 'rtl';
        document.body.innerHTML = `
            <div id="row" class="flex-row"></div>
            <strong dir="ltr"><span id="name and title" class="user-identity-presentation"></span></strong>
            <pre id="log"></pre>
            <article class="themed-html" dir="rtl">
                <p><code id="code"></code><span id="formula" class="katex"></span></p>
                <ul id="Arabic list"></ul>
                <blockquote id="Arabic quote"></blockquote>
            </article>
            <article class="themed-html" dir="ltr">
                <ul id="English list"></ul>
                <blockquote id="English quote"></blockquote>
            </article>
            <input id="email" type="email" />
            <input id="username" />
            <textarea id="about"></textarea>
            <input id="picture" type="file" />
            <div class="article-rich-editor__root">
                <div style="direction: ltr"><!-- as the editor draws its code blocks -->
                    <div id="line of code" class="cm-line"></div>
                    <div id="find window" class="cm-panels">
                        <div class="cm-panel cm-search"><button id="its end" name="close"></button></div>
                    </div>
                </div>
            </div>`;
    });

    it('does not turn a row round that already runs from right to left', () => {
        expect(styleOf('row').direction).toBe('rtl');
        expect(styleOf('row').flexDirection).toBe('row');
    });

    it('puts a title after the name as the page reads, inside a name written left to right too', () => {
        expect(styleOf('name and title').direction).toBe('rtl');
    });

    it.each(['log', 'code', 'formula'])('writes a %s from left to right', (id) => {
        expect(styleOf(id).direction).toBe('ltr');
        expect(styleOf(id).unicodeBidi).toBe('isolate');
    });

    it('aligns a log with its own start, so that its lines keep their indents', () => {
        expect(styleOf('log').textAlign).toBe('left');
    });

    it('begins a line of code in the article editor on the left', () => {
        expect(styleOf('line of code')).toMatchObject({ direction: 'ltr', textAlign: 'start' });
    });

    it('lays out the find window of a code block as the page, whose language it speaks', () => {
        expect(styleOf('find window').direction).toBe('rtl');
        expect(styleOf('its end')).toMatchObject({ left: '4px', right: 'auto' });
    });

    it('indents a list and marks a quote on the side their own text begins', () => {
        expect(styleOf('Arabic list')).toMatchObject({ paddingLeft: '0px', paddingRight: '20px' });
        expect(styleOf('English list')).toMatchObject({ paddingLeft: '20px', paddingRight: '0px' });
        expect(styleOf('English quote')).toMatchObject({
            borderLeftWidth: '3px',
            borderRightWidth: '0px',
        });
        expect(styleOf('Arabic quote')).toMatchObject({
            borderLeftWidth: '0px',
            borderRightWidth: '3px',
        });
    });

    it.each(['email', 'username'])('lets what is typed in %s run in its own direction', (id) => {
        expect(styleOf(id).unicodeBidi).toBe('plaintext');
        expect(styleOf(id).textAlign).toBe('right');
    });

    // A paragraph may begin with a Latin name, and a file field keeps its button on the right.
    it.each(['about', 'picture'])('leaves %s in the direction of the page', (id) => {
        expect(styleOf(id).unicodeBidi).toBe('normal');
    });
});
