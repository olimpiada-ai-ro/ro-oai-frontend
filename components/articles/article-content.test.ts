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

    it('routes contributor images through the same-origin optimizer', () => {
        const result = prepareArticleHtml(
            '<p>Chart</p><img src="https://tracking.example/chart.png?reader=42&amp;size=2" srcset="https://tracking.example/chart@2x.png 2x" alt="Scores">',
        );

        expect(result.html).toContain(
            'src="/_next/image?url=https%3A%2F%2Ftracking.example%2Fchart.png%3Freader%3D42%26size%3D2&amp;w=1600&amp;q=80"',
        );
        expect(result.html).toContain('loading="lazy"');
        expect(result.html).toContain('decoding="async"');
        expect(result.html).toContain('referrerpolicy="no-referrer"');
        expect(result.html).not.toContain('src="https://tracking.example');
        expect(result.html).not.toContain('srcset=');
    });

    it('normalizes a centralized absolute image URL to one local optimizer hop', () => {
        const backendOptimized =
            'https://platform.olimpiada-ai.ro/_next/image?url=https%3A%2F%2Fimages.example%2Fchart.png&amp;w=1600&amp;q=80';

        const result = prepareArticleHtml(`<img src="${backendOptimized}" alt="Scores">`);

        expect(result.html).toContain(
            'src="/_next/image?url=https%3A%2F%2Fimages.example%2Fchart.png&amp;w=1600&amp;q=80"',
        );
        expect(result.html.match(/_next\/image/g)).toHaveLength(1);
        expect(result.html).not.toContain('platform.olimpiada-ai.ro');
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
        expect(images[0].getAttribute('src')).toBe(
            '/_next/image?url=https%3A%2F%2Fexample.org%2Fa.png&w=1600&q=80',
        );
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
