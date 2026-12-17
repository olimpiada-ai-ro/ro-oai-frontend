import { describe, expect, it } from 'vitest';

import { renderCodeBlocks } from '@/lib/render-code-blocks';
import { renderLatex } from '@/lib/render-latex';

describe('renderLatex accessibility', () => {
    it('renders localized, keyboard-focusable copy controls when a label is provided', () => {
        document.body.innerHTML = renderLatex('<p>Formula: $$x &lt; y$$</p>', 'Copiază "formula"');

        const formula = document.querySelector<HTMLElement>('[data-latex]');

        expect(formula).not.toBeNull();
        expect(formula?.getAttribute('role')).toBe('button');
        expect(formula?.tabIndex).toBe(0);
        expect(formula?.getAttribute('aria-label')).toBe('Copiază "formula": x < y');
        expect(formula?.getAttribute('title')).toBe('Copiază "formula"');
        expect(formula?.dataset.latex).toBe('x < y');
    });

    it('retains math semantics when no interaction label is supplied', () => {
        document.body.innerHTML = renderLatex('<p>\\(x + y\\)</p>');

        const formula = document.querySelector<HTMLElement>('[data-latex]');

        expect(formula?.getAttribute('role')).toBe('math');
        expect(formula?.hasAttribute('tabindex')).toBe(false);
    });

    it('escapes apostrophes as well as quotes in the attributes it writes', () => {
        const rendered = renderLatex("<p>$f'(x)$</p>", 'Copy');

        expect(rendered).toContain('data-latex="f&#39;(x)"');
        expect(rendered).toContain('aria-label="Copy: f&#39;(x)"');
        document.body.innerHTML = rendered;
        expect(document.querySelector<HTMLElement>('[data-latex]')?.dataset.latex).toBe("f'(x)");
    });
});

/** The LaTeX source of each formula rendered in the document, in order. */
function renderedFormulas(): string[] {
    return Array.from(
        document.querySelectorAll<HTMLElement>('[data-latex]'),
        (formula) => formula.dataset.latex ?? '',
    );
}

describe('renderLatex and HTML tags', () => {
    it('keeps an attribute with `>` and a formula in double quotes as it is', () => {
        const html = '<p title="1 > 0 and $x$">Text</p>';

        expect(renderLatex(html)).toBe(html);
    });

    it('keeps an attribute with `>` and a formula in single quotes as it is', () => {
        const html = "<p title='1 > 0 and $x$'>Text</p>";

        expect(renderLatex(html)).toBe(html);
    });

    it('never turns markup inside an attribute value into elements', () => {
        // Tags used to end at the first `>`. The formula after it was rendered, its quotes closed
        // the value, and the image in the next attribute became an element.
        const html = '<p title="a>$x$" data-note="<img src=x onerror=alert(1)>">Text</p>';

        const rendered = renderLatex(html, 'Copy');

        expect(rendered).toBe(html);
        document.body.innerHTML = rendered;
        expect(document.querySelector('img')).toBeNull();
        expect(document.querySelector('p')?.getAttribute('title')).toBe('a>$x$');
    });

    it('still renders the formulas in the text around such attributes', () => {
        document.body.innerHTML = renderLatex(
            `<P TITLE="1 > 0 $y$" data-q='$z$ > 1'>Here $x$, and $a < b$.</P>`,
        );

        const paragraph = document.querySelector('p');
        expect(paragraph?.getAttribute('title')).toBe('1 > 0 $y$');
        expect(paragraph?.getAttribute('data-q')).toBe('$z$ > 1');
        expect(renderedFormulas()).toEqual(['x', 'a < b']);
    });

    it('does not render formulas inside <code> and <pre>, whatever their attributes', () => {
        document.body.innerHTML = renderLatex(
            '<pre><code class="language-text">$a$</code></pre>' +
                '<code title="1 > 0">$b$</code>' +
                "<pre data-x='>'><b>$c$</b></pre>" +
                '<p>$d$</p>',
        );

        expect(renderedFormulas()).toEqual(['d']);
        expect(document.querySelector('code')?.textContent).toBe('$a$');
    });

    it('keeps comments and the content of <style> and <textarea> as they are', () => {
        const html =
            '<!-- $a$ > $b$ --><style>p::after { content: "$c$"; }</style>' +
            '<textarea>$d$</textarea>';

        expect(renderLatex(html)).toBe(html);
    });

    it('keeps the formulas in <svg> as they are and renders the ones after it', () => {
        const svg = '<svg><text>$a$</text></svg>';

        const rendered = renderLatex(`${svg}<p>$b$</p>`);

        expect(rendered.startsWith(`${svg}<p>`)).toBe(true);
        document.body.innerHTML = rendered;
        expect(renderedFormulas()).toEqual(['b']);
    });

    it('renders the formulas after a code block, whose button has icons in <svg>', () => {
        const withCode = renderCodeBlocks('<p>$a$</p><pre><code>$b$</code></pre><p>$c$</p>');

        document.body.innerHTML = renderLatex(withCode);

        expect(withCode).toContain('<svg');
        expect(renderedFormulas()).toEqual(['a', 'c']);
    });

    it('keeps an unfinished tag at the end as it is', () => {
        const unfinished = '<a title="1 > 0 $y$';

        const rendered = renderLatex(`<p>$x$</p>${unfinished}`);

        expect(rendered.endsWith(`</p>${unfinished}`)).toBe(true);
        document.body.innerHTML = rendered;
        expect(renderedFormulas()).toEqual(['x']);
    });

    it('reads a long unfinished tag in linear time', () => {
        // The old pattern read the rest of the input again from every `<`.
        const html = `$x$ ${'<a'.repeat(100_000)}`;

        const started = performance.now();
        const rendered = renderLatex(html);

        expect(performance.now() - started).toBeLessThan(1000);
        expect(rendered.endsWith('<a'.repeat(100_000))).toBe(true);
    });
});
