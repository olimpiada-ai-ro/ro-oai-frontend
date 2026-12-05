import '@testing-library/jest-dom/vitest';

import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RichHtml } from '@/components/rich-html';
import { loadCodeRenderer, loadLatexRenderer } from '@/lib/rich-text';

// KaTeX stays "downloading" until a test lets it through.
const katex = vi.hoisted(() => {
    let arrive!: () => void;
    const arrived = new Promise<void>((resolve) => {
        arrive = resolve;
    });
    return { arrived, arrive };
});

vi.mock('@/lib/render-latex', async (importOriginal) => {
    await katex.arrived;
    return importOriginal();
});

const html = '<p>Scorul este $x^2$.</p><pre><code class="language-python">print(1)</code></pre>';
const codeLabels = { copy: 'Copiază', copied: 'Copiat' };

// The tests run in order: the first sees KaTeX arrive, the others find it loaded.
describe('RichHtml (Q-11)', () => {
    it('shows the HTML as it is, in the same element, until the libraries have loaded', async () => {
        // React retries a suspended render in tests only if it began inside an awaited act.
        await act(async () => {
            render(
                <RichHtml
                    as="article"
                    className="themed-html"
                    data-testid="rich"
                    html={html}
                    codeLabels={codeLabels}
                />,
            );
        });

        const unformatted = screen.getByTestId('rich');
        expect(unformatted.tagName).toBe('ARTICLE');
        expect(unformatted).toHaveClass('themed-html');
        expect(unformatted).toHaveTextContent('Scorul este $x^2$.');
        expect(unformatted.querySelector('.latex-formula')).toBeNull();

        await act(async () => {
            katex.arrive();
            await Promise.all([loadLatexRenderer(), loadCodeRenderer()]);
        });

        const formatted = screen.getByTestId('rich');
        expect(formatted.tagName).toBe('ARTICLE');
        expect(formatted).toHaveClass('themed-html');
        expect(formatted.querySelector('.latex-formula')).not.toBeNull();
        expect(formatted).not.toHaveTextContent('$x^2$');
        expect(formatted.querySelector('.code-block')).not.toBeNull();
    });

    it('formats at once when the libraries are already loaded', () => {
        const onFormatted = vi.fn();

        const { container } = render(
            <RichHtml
                html={html}
                formulaTooltip="Click pentru a copia formula"
                onFormatted={onFormatted}
            />,
        );

        expect(container.querySelector('.latex-formula')).not.toBeNull();
        expect(container.innerHTML).toContain('Click pentru a copia formula');
        // Without labels for the copy button, fenced code is left as it is.
        expect(container.querySelector('.code-block')).toBeNull();
        expect(onFormatted).toHaveBeenCalledTimes(1);
    });

    it('formats code blocks with the labels it is given', () => {
        const { container } = render(<RichHtml html={html} codeLabels={codeLabels} />);

        expect(container.querySelector('.code-block')).not.toBeNull();
        expect(container.innerHTML).toContain('Copiază');
    });
});
