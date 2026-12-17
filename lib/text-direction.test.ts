import { describe, expect, it } from 'vitest';

import { htmlDirection, isolated, textDirection } from '@/lib/text-direction';

describe('htmlDirection', () => {
    it('reads Arabic and Hebrew from right to left, every other language from left to right', () => {
        for (const page of ['ltr', 'rtl'] as const) {
            expect(htmlDirection('<p>استخدم بيانات التدريب لفهم الأنماط.</p>', page)).toBe('rtl');
            expect(htmlDirection('<p>השתמשו בנתוני האימון כדי להבין את הדפוסים.</p>', page)).toBe(
                'rtl',
            );
            expect(htmlDirection('<p>Folosește datele de antrenare.</p>', page)).toBe('ltr');
            expect(htmlDirection('<p>Використайте навчальні дані.</p>', page)).toBe('ltr');
            expect(htmlDirection('<p>使用训练数据。</p>', page)).toBe('ltr');
        }
    });

    // As `dir="auto"` would not: 14 of the 176 statements translated to these two languages do.
    it('is not misled by a text that begins with a name in Latin letters', () => {
        expect(
            htmlDirection(
                '<h1>Bank Marketing</h1><h2>الوصف</h2><p>تقوم مؤسسة مصرفية بحملة.</p>',
                'rtl',
            ),
        ).toBe('rtl');
        expect(htmlDirection('<p>DialectRO: סיווג ניבים של השפה הרומנית</p>', 'rtl')).toBe('rtl');
    });

    it('is not misled by a word of the other kind', () => {
        expect(
            htmlDirection('<p>The greeting السلام عليكم is in the first column.</p>', 'rtl'),
        ).toBe('ltr');
        expect(htmlDirection('<p>استخدم pandas و numpy لقراءة train.csv</p>', 'rtl')).toBe('rtl');
    });

    it('runs a text of both kinds as the page does', () => {
        const examples = '<p>Traduceți în română: «مرحبا بكم في المسابقة» și «שלום».</p>';
        expect(htmlDirection(examples, 'ltr')).toBe('ltr');
        expect(htmlDirection(examples, 'rtl')).toBe('rtl');
    });

    it('leaves out code, formulas, tags and character references', () => {
        expect(
            htmlDirection(
                '<p>شغّل هذا:</p><pre><code class="language-python">import pandas as pd\ntrain = pd.read_csv("train.csv")</code></pre>',
                'ltr',
            ),
        ).toBe('rtl');
        expect(htmlDirection('<p>احسب <code>mean_absolute_error</code>.</p>', 'ltr')).toBe('rtl');
        expect(htmlDirection('<p>لكل <var>learning_rate</var>.</p>', 'ltr')).toBe('rtl');
        expect(
            htmlDirection('<p>احسب $\\frac{\\partial Loss}{\\partial weight}$.</p>', 'ltr'),
        ).toBe('rtl');
        expect(htmlDirection('<p>النتيجة: $$Metric = 0.5 \\cdot Acc_{old}$$</p>', 'ltr')).toBe(
            'rtl',
        );
        expect(
            htmlDirection('<p>احسب \\[\\mathrm{precision} = \\frac{TP}{TP + FP}\\]</p>', 'ltr'),
        ).toBe('rtl');
        expect(
            htmlDirection('<p>عرّف \\(\\mathrm{recall} = \\frac{TP}{TP + FN}\\).</p>', 'ltr'),
        ).toBe('rtl');
        expect(htmlDirection('<a href="https://example.test/documentation">هنا</a>', 'ltr')).toBe(
            'rtl',
        );
        expect(htmlDirection('<p>&nbsp;&nbsp;&quot;هنا&quot;&nbsp;</p>', 'ltr')).toBe('rtl');
    });

    it('leaves the choice to the element around it when there is nothing to read', () => {
        expect(htmlDirection('', 'rtl')).toBeUndefined();
        expect(htmlDirection('<p>1.5 + 2 = 3.5</p>', 'rtl')).toBeUndefined();
        expect(htmlDirection('<pre><code>print(1)</code></pre>', 'rtl')).toBeUndefined();
        expect(htmlDirection('<img src="chart.png" alt="Chart" />', 'rtl')).toBeUndefined();
    });

    // Articles are written by anybody who has an account.
    it('takes no longer than the text is long', () => {
        const started = performance.now();
        for (const piece of ['<code>', '$', '$$', '$a', '&', '<', '\\(', '\\[', '\\(a\\]']) {
            htmlDirection(piece.repeat(200_000), 'rtl');
            textDirection(piece.repeat(200_000), 'ltr');
        }
        expect(performance.now() - started).toBeLessThan(5_000);
    });
});

describe('textDirection', () => {
    it('reads a title or a description by all its words, against the page only when it must', () => {
        expect(textDirection('DialectRO: סיווג ניבים של השפה הרומנית', 'rtl')).toBe('rtl');
        // A long name in Latin letters, a short word in Arabic: words count, not letters.
        expect(textDirection('مشروع OROBOROUS', 'rtl')).toBe('rtl');
        expect(textDirection('DialectRO: סיווג ניבים של השפה הרומנית', 'ltr')).toBe('rtl');
        expect(textDirection('Python هي لغة برمجة شائعة', 'rtl')).toBe('rtl');
        expect(textDirection('Bank Marketing', 'rtl')).toBe('ltr');
        expect(textDirection('Predict whether a client subscribes.', 'rtl')).toBe('ltr');
        expect(textDirection('Predict whether a client subscribes.', 'ltr')).toBe('ltr');
        expect(textDirection('2026', 'rtl')).toBeUndefined();
    });
});

describe('isolated', () => {
    const [leftToRight, rightToLeft, end] = [0x2066, 0x2067, 0x2069].map((code) =>
        String.fromCharCode(code),
    );

    it('sets a text apart that runs against the page, with the marks at its ends', () => {
        expect(isolated('Will it rain?', 'rtl')).toBe(`${leftToRight}Will it rain?${end}`);
        expect(isolated('هل ستمطر؟', 'ltr')).toBe(`${rightToLeft}هل ستمطر؟${end}`);
    });

    it('leaves the others as they are, for a search or a reader', () => {
        expect(isolated('Will it rain?', 'ltr')).toBe('Will it rain?');
        expect(isolated('هل ستمطر؟', 'rtl')).toBe('هل ستمطر؟');
        // No words, so no direction of its own.
        expect(isolated('2026', 'rtl')).toBe('2026');
        expect(isolated('', 'rtl')).toBe('');
    });
});
