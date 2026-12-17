import { describe, expect, it } from 'vitest';

import { renderCodeBlocks } from '@/lib/render-code-blocks';

const labels = { copy: 'Copiază', copied: 'Copiat' };

/** The source each rendered block copies, in order. */
function copiedSources(): string[] {
    return Array.from(
        document.querySelectorAll<HTMLElement>('.code-block__copy'),
        (button) => button.dataset.codeSource ?? '',
    );
}

describe('renderCodeBlocks', () => {
    it('highlights fenced code and keeps its source for copying', () => {
        const rendered = renderCodeBlocks(
            '<p>Cod:</p><pre><code class="language-python">print(\'a\' &lt; "b")\n</code></pre>',
            labels,
        );

        expect(rendered).toContain('data-code-source="print(&#39;a&#39; &lt; &quot;b&quot;)"');
        document.body.innerHTML = rendered;
        expect(document.querySelector<HTMLElement>('.code-block')?.dataset.codeLang).toBe('python');
        expect(copiedSources()).toEqual(['print(\'a\' < "b")']);
        expect(document.querySelector('p')?.textContent).toBe('Cod:');
    });

    it('finds the tags of a block whose attributes hold `>`', () => {
        document.body.innerHTML = renderCodeBlocks(
            `<pre data-x="a>b"><code class="language-js" title='1 > 0'>let a = 1;</code></pre>`,
            labels,
        );

        expect(document.querySelector<HTMLElement>('.code-block')?.dataset.codeLang).toBe('js');
        expect(copiedSources()).toEqual(['let a = 1;']);
    });

    it('keeps a block written in an attribute value or a comment as it is', () => {
        const html =
            '<p title="<pre><code>x</code></pre>" data-note="<img src=x onerror=alert(1)>">Text</p>' +
            "<p title='<pre><code>y</code></pre>'>Text</p>" +
            '<!-- <pre><code>z</code></pre> -->';

        expect(renderCodeBlocks(html, labels)).toBe(html);
    });

    it('keeps a block with tags in it as it is', () => {
        const html =
            '<pre><code><a title="</code></pre><img src=x onerror=alert(1)>">x</a></code></pre>' +
            // The block holds the end of the table. Without it, the cell after the block, which a
            // browser drops there, would be part of the table, and its handler would run.
            '<table><tr><td><pre><code></td></tr></table>x</code></pre>' +
            '<td onmouseover="alert(1)">y</td>';

        expect(renderCodeBlocks(html, labels)).toBe(html);
    });

    it('keeps an unfinished block or tag as it is, in linear time', () => {
        for (const html of ['<pre'.repeat(50_000), '<pre><code>'.repeat(50_000)]) {
            const started = performance.now();
            const rendered = renderCodeBlocks(html, labels);

            expect(performance.now() - started).toBeLessThan(1000);
            expect(rendered).toBe(html);
        }
    });
});
