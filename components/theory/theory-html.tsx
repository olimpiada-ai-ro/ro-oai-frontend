'use client';

import { useMemo } from 'react';

import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';
import { renderLatex } from '@/lib/render-latex';
import { keepPunctuationWithFormulas } from '@/lib/theory';
import { cn } from '@/lib/utils';

/**
 * A question's text (task T-17): HTML the backend rendered from Markdown, with its
 * `$...$` formulas drawn here. Formulas stay plain math, not buttons, because options
 * are shown inside their radio button's label.
 */
export function TheoryHtml({
    html,
    className,
    inline = false,
}: {
    html: string;
    className?: string;
    inline?: boolean;
}) {
    const rendered = useMemo(
        () => normalizeAuthoredHtmlAnchorTargets(renderLatex(keepPunctuationWithFormulas(html))),
        [html],
    );
    const Tag = inline ? 'span' : 'div';
    return (
        <Tag
            className={cn(
                'themed-html text-[var(--platform-ink)] [&_.latex-display]:overflow-x-auto [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
                inline && 'block',
                className,
            )}
            dangerouslySetInnerHTML={{ __html: rendered }}
        />
    );
}
