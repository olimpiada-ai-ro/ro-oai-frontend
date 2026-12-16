import '@testing-library/jest-dom/vitest';

import { DirectionProvider } from '@radix-ui/react-direction';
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

describe('the direction of authored HTML', () => {
    const shown = (html: string, as?: 'span', page: 'ltr' | 'rtl' = 'ltr') => {
        const { container } = render(
            <DirectionProvider dir={page}>
                <RichHtml html={html} as={as} />
            </DirectionProvider>,
        );
        return container.firstElementChild!;
    };

    it('is that of its own text, whatever the page it stands on', () => {
        for (const page of ['ltr', 'rtl'] as const) {
            expect(shown('<p>استخدم بيانات التدريب.</p>', undefined, page)).toHaveAttribute(
                'dir',
                'rtl',
            );
            expect(shown('<p>Use the training data.</p>', undefined, page)).toHaveAttribute(
                'dir',
                'ltr',
            );
        }
    });

    it("is the page's for a text of both kinds", () => {
        const examples = '<p>Traduceți în română: «مرحبا بكم في المسابقة» și «שלום».</p>';
        expect(shown(examples, undefined, 'ltr')).toHaveAttribute('dir', 'ltr');
        expect(shown(examples, undefined, 'rtl')).toHaveAttribute('dir', 'rtl');
    });

    it('is the one given, if any', () => {
        render(<RichHtml html="<p>Use the training data.</p>" dir="rtl" data-testid="given" />);
        expect(screen.getByTestId('given')).toHaveAttribute('dir', 'rtl');
    });

    it('stays that of the page without words', () => {
        expect(shown('<p>$x^2$</p>')).not.toHaveAttribute('dir');
    });

    it('aligns a block with its text, so that list marks stand next to it', () => {
        expect(shown('<ul><li>Read the data.</li></ul>')).toHaveClass('text-start');
        // An answer of a question stays next to its radio button.
        expect(shown('0.5', 'span')).not.toHaveClass('text-start');
    });
});
