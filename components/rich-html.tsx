'use client';

import { Suspense, use, useEffect, useMemo, type HTMLAttributes } from 'react';

import { loadCodeRenderer, loadLatexRenderer, type TrackedPromise } from '@/lib/rich-text';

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

/** A loaded library at once; one still loading by suspending until it has loaded. */
function read<T>(promise: TrackedPromise<T>): T {
    return promise.status === 'fulfilled' ? (promise.value as T) : use(promise as Promise<T>);
}

function FormattedHtml({
    html,
    formulaTooltip,
    codeLabels,
    as: Tag = 'div',
    onFormatted,
    ...rest
}: RichHtmlProps) {
    // Both libraries start loading before either is waited for.
    const latexRenderer = loadLatexRenderer();
    const codeRenderer = codeLabels ? loadCodeRenderer() : null;
    const renderLatex = read(latexRenderer);
    const renderCodeBlocks = codeRenderer ? read(codeRenderer) : null;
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
 */
export function RichHtml(props: RichHtmlProps) {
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
