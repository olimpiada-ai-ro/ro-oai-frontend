'use client';

import { useMemo } from 'react';
import { ListTree } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { createCodeCopyHandler } from '@/components/code-block-copy';
import { createLatexClickHandler, createLatexKeyDownHandler } from '@/components/latex-content';
import { RichHtml } from '@/components/rich-html';
import { readAttributes, rewriteHeadings, tokenizeHtml, writeStartTag } from '@/lib/html-tokens';
import { normalizeAuthoredHtmlAnchorTargets } from '@/lib/normalize-authored-html';

type Heading = { id: string; level: number; text: string };

/** Attributes an external image loses: they would load it, or are set again. */
const DROPPED_IMAGE_ATTRIBUTES = new Set([
    'src',
    'srcset',
    'loading',
    'decoding',
    'referrerpolicy',
]);

const PROXIED_IMAGE_ATTRIBUTES = [
    { name: 'loading', value: 'lazy' },
    { name: 'decoding', value: 'async' },
    { name: 'referrerpolicy', value: 'no-referrer' },
];

/** The same-origin optimizer's URL, written for HTML, for an image's `src` as written. */
function proxiedImageSource(encodedSource: string): string {
    const externalSource = encodedSource.replaceAll('&amp;', '&');
    let imageTarget = externalSource;
    try {
        const parsedSource = new URL(externalSource);
        const nestedTarget =
            parsedSource.pathname === '/_next/image' ? parsedSource.searchParams.get('url') : null;
        if (nestedTarget && new URL(nestedTarget).protocol === 'https:') {
            // Normalize an absolute backend optimizer URL back to one
            // local optimizer hop. The outer host is never trusted.
            imageTarget = nestedTarget;
        }
    } catch {
        // Sanitized backend HTML contains absolute HTTPS image URLs.
    }
    return `/_next/image?url=${encodeURIComponent(imageTarget)}&amp;w=1600&amp;q=80`;
}

function proxyExternalArticleImages(source: string): string {
    if (!/<img/i.test(source)) return source;

    // Images and their attributes are read as a browser reads them, so that none is taken from
    // an attribute value or a comment, and are written back so that it reads them the same.
    const result: string[] = [];
    let done = 0;
    for (const token of tokenizeHtml(source)) {
        if (token.type !== 'startTag' || token.name !== 'img') continue;
        const attributes = readAttributes(source.slice(token.start, token.end)) ?? [];
        // Of attributes with the same name, a browser keeps the first.
        const src = attributes.find(({ name }) => name === 'src');
        if (!src || !/^https:\/\//i.test(src.value)) continue;

        const kept = attributes.flatMap((attribute) => {
            if (attribute === src) return [{ name: 'src', value: proxiedImageSource(src.value) }];
            return DROPPED_IMAGE_ATTRIBUTES.has(attribute.name) ? [] : [attribute];
        });
        // Readers contact only our same-origin, cached image optimizer. The
        // contributor-controlled host never receives their IP or referrer.
        result.push(
            source.slice(done, token.start),
            writeStartTag('img', [...kept, ...PROXIED_IMAGE_ATTRIBUTES]),
        );
        done = token.end;
    }
    result.push(source.slice(done));
    return result.join('');
}

function plainText(value: string): string {
    return value
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
}

function slugify(value: string): string {
    return value
        .normalize('NFKD')
        .replace(/\p{Mark}/gu, '')
        .toLowerCase()
        .replace(/[^\p{Letter}\p{Number}\s-]/gu, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

export function prepareArticleHtml(source: string): { html: string; headings: Heading[] } {
    const headings: Heading[] = [];
    const usedIds = new Set<string>();
    let index = 0;

    const normalized = rewriteHeadings(proxyExternalArticleImages(source), (heading) => {
        const level = Math.min(heading.level + 1, 6);
        const text = plainText(heading.content);
        const requestedId = heading.attributes.find(({ name }) => name === 'id')?.value || text;
        const baseId = slugify(requestedId) || `section-${index + 1}`;
        let id = baseId;
        let duplicate = 2;
        while (usedIds.has(id)) id = `${baseId}-${duplicate++}`;
        usedIds.add(id);
        if (text) headings.push({ id, level, text });
        index += 1;

        const attributes = heading.attributes.filter(({ name }) => name !== 'id');
        return { level, attributes: [...attributes, { name: 'id', value: id }] };
    });

    return { html: normalized, headings };
}

export function ArticleContent({ html, language }: { html: string; language?: string }) {
    const t = useTranslations('articles');
    const tCommon = useTranslations('common');
    const prepared = useMemo(() => prepareArticleHtml(html), [html]);
    const articleHtml = useMemo(
        () => normalizeAuthoredHtmlAnchorTargets(prepared.html),
        [prepared.html],
    );
    const onCodeCopy = useMemo(() => createCodeCopyHandler(tCommon('codeCopied')), [tCommon]);
    const onLatexClick = useMemo(() => createLatexClickHandler(tCommon('latexCopied')), [tCommon]);
    const onLatexKeyDown = useMemo(
        () => createLatexKeyDownHandler(tCommon('latexCopied')),
        [tCommon],
    );

    return (
        <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_17rem]">
            <RichHtml
                as="article"
                lang={language}
                className="themed-html min-w-0 max-w-[76ch] text-[var(--platform-ink)] xl:col-start-1 xl:row-start-1 [&_h2]:scroll-mt-28 [&_h3]:scroll-mt-28"
                html={articleHtml}
                formulaTooltip={tCommon('clickToCopyFormula')}
                codeLabels={{ copy: tCommon('copyCode'), copied: tCommon('codeCopied') }}
                onClick={(event) => {
                    onCodeCopy(event);
                    onLatexClick(event);
                }}
                onKeyDown={onLatexKeyDown}
            />

            {prepared.headings.length > 1 ? (
                <aside className="min-w-0 xl:col-start-2 xl:row-start-1">
                    <nav
                        aria-labelledby="article-toc-heading"
                        className="border-y border-[var(--platform-line-strong)] py-4 xl:sticky xl:top-24 xl:border"
                    >
                        <h2
                            id="article-toc-heading"
                            className="flex items-center gap-2 px-3 text-sm font-bold text-[var(--platform-ink)]"
                        >
                            <ListTree
                                className="h-4 w-4 text-[var(--platform-violet)]"
                                aria-hidden="true"
                            />
                            {t('tableOfContents')}
                        </h2>
                        <ol className="mt-3 max-h-[55dvh] overflow-y-auto px-2">
                            {prepared.headings.map((heading) => (
                                <li
                                    key={heading.id}
                                    style={{
                                        paddingInlineStart: `${Math.max(0, heading.level - 2) * 10}px`,
                                    }}
                                >
                                    <a
                                        href={`#${heading.id}`}
                                        className="flex min-h-11 items-center px-2 py-2 text-sm leading-5 text-[var(--platform-ink-muted)] transition-colors hover:bg-[var(--platform-paper-strong)] hover:text-[var(--platform-violet-strong)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--platform-focus)] dark:hover:text-[var(--platform-violet)]"
                                    >
                                        {heading.text}
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </nav>
                </aside>
            ) : null}
        </div>
    );
}
