import { describe, expect, it } from 'vitest';

import { prepareArticleHtml } from '@/components/articles/article-content';

describe('article content preparation', () => {
    it('keeps a single page h1 and gives duplicate headings stable unique anchors', () => {
        const result = prepareArticleHtml(
            '<h1>Overview</h1><h2 id="example">Example</h2><h2>Example</h2>',
        );

        expect(result.html).toContain('<h2 id="overview">Overview</h2>');
        expect(result.html).toContain('<h3 id="example">Example</h3>');
        expect(result.html).toContain('<h3 id="example-2">Example</h3>');
        expect(result.headings.map((heading) => heading.id)).toEqual([
            'overview',
            'example',
            'example-2',
        ]);
    });

    it('leaves images as the backend wrote them, none through the image optimizer', () => {
        // The optimizer serves only the logos, and articles' images never showed through it.
        // Uploaded images come as `/article-media/<id>`, and an image from another site as its
        // description; a presigned storage link (from a backend before 2.11) loads as it is.
        const html =
            '<p>Chart</p>' +
            '<img src="/article-media/8e1327fe-5678-4abc-9abc-123456789012" alt="Chart" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
            '<img src="https://storage.example/article-images/a.png?X-Amz-Expires=7200&amp;X-Amz-Signature=abc" alt="Scores">' +
            '<p>Diagram hosted elsewhere</p>';

        const result = prepareArticleHtml(html);

        expect(result.html).toBe(html);
        expect(result.html).not.toContain('/_next/image');
    });

    it('preserves safe authored image dimensions for public/editor preview fidelity', () => {
        const result = prepareArticleHtml(
            '<img src="/article-media/8e1327fe-5678-4abc-9abc-123456789012" width="420" height="236" alt="Projection diagram">',
        );

        expect(result.html).toContain('width="420"');
        expect(result.html).toContain('height="236"');
        expect(result.html).toContain('/article-media/8e1327fe-5678-4abc-9abc-123456789012');
    });

    it('reads image and heading attributes as a browser does', () => {
        // The backend's cleaning keeps `<` and `>` in attribute values. The old patterns ended
        // these tags at the `>` in the title, and the image written in it became an element.
        const markup = 'a><img src=x onerror=alert(1)>';

        const result = prepareArticleHtml(
            `<h2 title="${markup}">Heading</h2>` +
                `<p><img src="https://example.org/a.png" alt="x" title="${markup}"></p>`,
        );

        document.body.innerHTML = result.html;
        const images = document.querySelectorAll('img');
        expect(images).toHaveLength(1);
        expect(images[0].getAttribute('title')).toBe(markup);
        expect(images[0].getAttribute('src')).toBe('https://example.org/a.png');
        expect(document.querySelector('h3')?.getAttribute('title')).toBe(markup);
        expect(result.headings).toEqual([{ id: 'heading', level: 3, text: 'Heading' }]);
    });

    it('keeps images and headings written in attribute values or comments as they are', () => {
        const html =
            `<p title="<h2>A</h2><img src='https://example.org/a.png'>">Text</p>` +
            '<!-- <img src="https://example.org/b.png"> -->';

        expect(prepareArticleHtml(html).html).toBe(html);
    });

    it('takes an image source from its src attribute only', () => {
        const html = '<img data-src="https://tracking.example/a.png" src="/article-media/1">';

        expect(prepareArticleHtml(html).html).toBe(html);
    });

    it('prepares long unfinished HTML in linear time', () => {
        for (const html of ['<h2>'.repeat(50_000), '<img '.repeat(50_000)]) {
            const started = performance.now();
            const result = prepareArticleHtml(html);

            expect(performance.now() - started).toBeLessThan(1000);
            expect(result.html).toBe(html);
        }
    });
});
