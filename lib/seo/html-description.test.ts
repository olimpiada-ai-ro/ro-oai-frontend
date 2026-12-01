import { describe, expect, it } from 'vitest';

import { htmlToDescription } from '@/lib/seo/html-description';

describe('htmlToDescription', () => {
    it('turns lesson HTML into one line of plain text', () => {
        expect(
            htmlToDescription(
                '<h1>Curs 9 &ndash; Arbori</h1>\n<p>Arbori de <strong>decizie</strong> &amp; &bdquo;entropie&rdquo;.</p>',
            ),
        ).toBe('Curs 9 – Arbori Arbori de decizie & „entropie”.');
    });

    it('drops scripts and styles and decodes numeric entities', () => {
        expect(
            htmlToDescription(
                '<style>p{}</style><p>&#536;tiin&#x21B;&#259;</p><script>x()</script>',
            ),
        ).toBe('Știință');
    });

    it('keeps unknown entities and replaces invalid code points', () => {
        expect(htmlToDescription('<p>a &unknown; b &#0; c</p>')).toBe('a &unknown; b c');
    });

    it('cuts long text to the SEO length', () => {
        const description = htmlToDescription(`<p>${'a '.repeat(200)}</p>`);

        expect(description.length).toBeLessThanOrEqual(155);
        expect(description.endsWith('...')).toBe(true);
    });

    it('returns an empty string for markup without text', () => {
        expect(htmlToDescription('<div><img src="x.png" alt=""></div>')).toBe('');
    });
});
