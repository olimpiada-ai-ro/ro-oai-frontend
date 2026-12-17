'use client';

import { useDirection } from '@radix-ui/react-direction';
import { Suspense, use, useEffect, useMemo, type HTMLAttributes } from 'react';

import { loadCodeRenderer, loadLatexRenderer, type TrackedPromise } from '@/lib/rich-text';
import { htmlDirection } from '@/lib/text-direction';
import { cn } from '@/lib/utils';

type RichHtmlProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'dangerouslySetInnerHTML'> & {
    /** The HTML, ready to show but for its LaTeX and fenced code. */
    html: string;
    /** The title of each formula, which copies its source when clicked. */
    formulaTooltip?: string;
    /** The labels of the copy button: given, fenced code is formatted as code blocks too. */
    codeLabels?: { copy: string; copied: string };
    as?: 'div' | 'span' | 'article' | 'section';
    /**
     * Called once the formatted HTML is in the document, for code that reads its elements. Keep
     * it stable (useCallback): it is called again whenever it changes.
     */
    onFormatted?: () => void;
};

type LatexRenderer = Awaited<ReturnType<typeof loadLatexRenderer>>;
type CodeRenderer = Awaited<ReturnType<typeof loadCodeRenderer>>;

/** The promise as React's types for `use` take it; React still reads its `status` and `value`. */
function usable<T>(promise: TrackedPromise<T>): Promise<T> {
    return promise;
}

/**
 * Waits for the libraries, then formats with them.
 *
 * Read directly once both have loaded; otherwise waited for with `use`, each one, always in the
 * same order, since React tells what a render waits for by the order of those calls. This
 * component has no hooks: a render retried after waiting sets up hooks only inside `use`, so a
 * hook here could follow none. The old version skipped `use` for a library that had loaded,
 * and React 19.3 (Next.js 16.5) failed the retried render of every article, five times
 * ("Update hook called on initial render"). Not calling `use` once both are there keeps the
 * render synchronous, as tests in a synchronous `act` expect.
 */
function FormattedHtml(props: RichHtmlProps) {
    // Both libraries start loading before either is waited for.
    const latexRenderer = loadLatexRenderer();
    const codeRenderer = props.codeLabels ? loadCodeRenderer() : null;
    const loaded =
        latexRenderer.status === 'fulfilled' &&
        (codeRenderer === null || codeRenderer.status === 'fulfilled');
    const renderLatex = loaded ? (latexRenderer.value ?? null) : use(usable(latexRenderer));
    const renderCodeBlocks =
        codeRenderer === null
            ? null
            : loaded
              ? (codeRenderer.value ?? null)
              : use(usable(codeRenderer));

    return <Formatted {...props} renderLatex={renderLatex} renderCodeBlocks={renderCodeBlocks} />;
}

function Formatted({
    html,
    formulaTooltip,
    codeLabels,
    as: Tag = 'div',
    onFormatted,
    renderLatex,
    renderCodeBlocks,
    ...rest
}: RichHtmlProps & { renderLatex: LatexRenderer; renderCodeBlocks: CodeRenderer }) {
    const copy = codeLabels?.copy;
    const copied = codeLabels?.copied;

    const formatted = useMemo(() => {
        // Code first, so that LaTeX inside code blocks stays as written.
        const withCode = renderCodeBlocks ? renderCodeBlocks(html, { copy, copied }) : html;
        return renderLatex ? renderLatex(withCode, formulaTooltip) : withCode;
    }, [html, renderLatex, renderCodeBlocks, copy, copied, formulaTooltip]);

    useEffect(() => {
        onFormatted?.();
    }, [formatted, onFormatted]);

    return <Tag {...rest} dangerouslySetInnerHTML={{ __html: formatted }} />;
}

/**
 * HTML whose LaTeX and fenced code are formatted with KaTeX and highlight.js (Q-11).
 *
 * The server sends it formatted, as before, but the browser loads the two libraries only for
 * pages that show such HTML, instead of with every page. On a page the server rendered, React
 * keeps the server's HTML until they have loaded. On a page reached by navigating in the
 * browser before they have loaded, the HTML stands in unformatted for that moment, in the same
 * element.
 *
 * It runs in the direction of its own text, if that is clearly not the page's: on the Arabic site
 * many statements are in English. As a block it is aligned that way too, so that the marks of
 * its lists stand next to their text.
 */
export function RichHtml({ className, ...given }: RichHtmlProps) {
    const page = useDirection();
    const direction = useMemo(() => htmlDirection(given.html, page), [given.html, page]);
    const props = {
        dir: direction,
        className: cn(given.as !== 'span' && 'text-start', className),
        ...given,
    };
    const {
        html,
        formulaTooltip: _formulaTooltip,
        codeLabels: _codeLabels,
        as: Tag = 'div',
        onFormatted: _onFormatted,
        ...rest
    } = props;
    return (
        <Suspense fallback={<Tag {...rest} dangerouslySetInnerHTML={{ __html: html }} />}>
            <FormattedHtml {...props} />
        </Suspense>
    );
}
