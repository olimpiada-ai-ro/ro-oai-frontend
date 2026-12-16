import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createFormatter, createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { answerAsChrome } from '@/lib/__tests__/chrome-intl';
import { supplyGeorgianAndKazakh } from '@/lib/georgian-kazakh-intl';
import { SUPPORTED_LOCALES } from '@/lib/types';

const LANGUAGES = ['ka', 'kk'] as const;
const friday = new Date('2026-12-11T15:40:00Z');
const inRomania = { timeZone: 'Europe/Bucharest' } as const;

/** A Chrome with the two languages added. Node's own `Intl` is what the server writes with. */
function suppliedChrome(browserLanguage?: string) {
    const server = answerAsChrome(browserLanguage);
    supplyGeorgianAndKazakh();
    return server;
}

/** What a reader sees of a round, a notification, a score, a problem's authors and a country. */
const samples = (locale: string) => [
    new Intl.DateTimeFormat(locale, { dateStyle: 'long', ...inRomania }).format(friday),
    new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        ...inRomania,
    }).format(friday),
    new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(5, 'day'),
    new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day'),
    new Intl.NumberFormat(locale).format(12345.5),
    new Intl.ListFormat(locale).format(['Ana', 'Mihai']),
    new Intl.DisplayNames([locale], { type: 'region' }).of('RO'),
];

describe('Georgian and Kazakh in Chrome', () => {
    it('are missing without the supply', () => {
        answerAsChrome();
        expect(samples('ka')).toEqual([
            'December 11, 2026',
            'Dec 11, 2026, 5:40 PM',
            'in 5 days',
            'yesterday',
            '12,345.5',
            'Ana and Mihai',
            'Romania',
        ]);
        expect(samples('kk')).toEqual([
            '2026 M12 11',
            '2026 M12 11 17:40',
            '+5 d',
            'yesterday',
            '12,345.5',
            'Ana, Mihai',
            'Romania',
        ]);
    });

    it.each([
        [
            'ka',
            '11 დეკემბერი, 2026',
            '11 დეკ. 2026, 17:40',
            '5 დღეში',
            'გუშინ',
            '12\u00a0345,5',
            'Ana და Mihai',
            'რუმინეთი',
        ],
        [
            'kk',
            '2026 ж. 11 желтоқсан',
            '2026 ж. 11 жел., 17:40',
            '5 күннен кейін',
            'кеше',
            '12\u00a0345,5',
            'Ana және Mihai',
            'Румыния',
        ],
    ])('are written as their readers write them: %s', (locale, ...expected) => {
        suppliedChrome();
        expect(samples(locale)).toEqual(expected);
    });

    it.each(['ro-RO', 'ru-RU', 'ar-EG', 'ja-JP'])(
        'do not depend on the language of the browser: %s',
        (browserLanguage) => {
            const server = suppliedChrome(browserLanguage);
            const written = samples('ka');
            Object.assign(Intl, server);
            expect(written).toEqual(samples('ka'));
        },
    );
});

describe('what the browser writes is what the server wrote', () => {
    const YEARS = [undefined, 'numeric'] as const;
    const MONTHS = [undefined, 'numeric', '2-digit', 'short', 'long'] as const;
    const DAYS = [undefined, 'numeric', '2-digit'] as const;
    const STYLES = [undefined, 'short', 'medium', 'long'] as const;
    const TIMES = [
        {},
        { hour: '2-digit', minute: '2-digit' },
        { hour: 'numeric', minute: '2-digit' },
        { hour: 'numeric', minute: 'numeric', second: 'numeric' },
    ] as const;

    const styles = STYLES.flatMap((dateStyle) =>
        ([undefined, 'short', 'medium'] as const).map((timeStyle) => ({ dateStyle, timeStyle })),
    );
    const fields = YEARS.flatMap((year) =>
        MONTHS.flatMap((month) =>
            DAYS.flatMap((day) => TIMES.map((time) => ({ year, month, day, ...time }))),
        ),
    );
    /** A single number beside a time, or a year and a day without a month, is nothing to read. */
    const isDate = ({ year, month, day }: (typeof fields)[number]) =>
        [year, month, day].every((field) => !field) ||
        month === 'short' ||
        month === 'long' ||
        (Boolean(month) && Boolean(year || day));
    const shortYears = [
        { year: '2-digit', month: '2-digit', day: '2-digit' },
        { year: '2-digit', month: 'long' },
    ] as const;
    const shapes = [...styles, ...fields.filter(isDate), ...shortYears].map(
        (shape) => Object.fromEntries(Object.entries(shape).filter(([, value]) => value)) as object,
    );

    // Every day of a year, at every hour and minute.
    const moments = Array.from(
        { length: 366 },
        (_, i) => new Date(Date.UTC(2026, 11, 1 + i, (i * 7) % 24, (i * 13) % 60, (i * 29) % 60)),
    );

    it.each(LANGUAGES)('in every kind of date: %s', (locale) => {
        const server = suppliedChrome();
        expect(shapes.length).toBeGreaterThan(100);
        for (const shape of shapes) {
            const options = { ...shape, ...inRomania };
            const browser = new Intl.DateTimeFormat(locale, options);
            const own = new server.DateTimeFormat(locale, options);
            const written = moments.map((moment) => browser.format(moment));
            expect(written, JSON.stringify(shape)).toEqual(moments.map((m) => own.format(m)));
        }
    });

    it.each(LANGUAGES)(
        "in the reader's own time zone, and for a number or no date: %s",
        (locale) => {
            const server = suppliedChrome();
            const options = { dateStyle: 'long', timeStyle: 'short' } as const;
            const browser = new Intl.DateTimeFormat(locale, options);
            const own = new server.DateTimeFormat(locale, options);
            expect(browser.format(friday)).toBe(own.format(friday));
            expect(browser.format(friday.getTime())).toBe(own.format(friday));
            expect(new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format()).toBe(
                new server.DateTimeFormat(locale, { dateStyle: 'long' }).format(),
            );
            expect(() => browser.format(new Date('not a date'))).toThrow(RangeError);
        },
    );

    it.each(LANGUAGES)('in every relative time: %s', (locale) => {
        const server = suppliedChrome();
        const units = ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'];
        const values = [0, -0, 1, -1, 2, -2, 3, -3, 5, 21, 100, 1.5, -1500, 12345];
        for (const numeric of ['always', 'auto'] as const) {
            const browser = new Intl.RelativeTimeFormat(locale, { numeric });
            const own = new server.RelativeTimeFormat(locale, { numeric });
            for (const unit of [...units, 'days'] as Intl.RelativeTimeFormatUnit[]) {
                expect(values.map((value) => browser.format(value, unit))).toEqual(
                    values.map((value) => own.format(value, unit)),
                );
            }
        }
    });

    it.each(LANGUAGES)('in every number: %s', (locale) => {
        const server = suppliedChrome();
        const values = [0, 7, 9.5, 99.994, 999, 1000, 1234.5, 9999, 10000, 1234567.891, -3, 0.0567];
        const kinds: Intl.NumberFormatOptions[] = [
            {},
            { maximumFractionDigits: 0 },
            { maximumFractionDigits: 2 },
            { minimumFractionDigits: 2, maximumFractionDigits: 2 },
            { minimumIntegerDigits: 2, useGrouping: false },
            { style: 'percent', maximumFractionDigits: 0 },
            { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 },
        ];
        for (const options of kinds) {
            const browser = new Intl.NumberFormat(locale, options);
            const own = new server.NumberFormat(locale, options);
            expect(values.map(browser.format)).toEqual(values.map(own.format));
        }
    });

    // After an update of Unicode's data, `npx vitest run lib/georgian-kazakh-intl.test.ts -u`
    // writes the names anew.
    it('in every name of a country', async () => {
        const server = suppliedChrome();
        const inEnglish = new server.DisplayNames('en', { type: 'region' });
        const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
        // Groups of countries, islands without a code of their own, and codes for testing.
        const others = /AC|CP|CQ|DG|EA|EU|EZ|IC|QO|TA|UN|XA|XB|ZZ/;
        const countries = letters
            .flatMap((first) => letters.map((second) => first + second))
            .filter((code) => inEnglish.of(code) !== code && !others.test(code))
            // A code that now stands for another, as UK does for GB.
            .filter((code) => new Intl.Locale(`und-${code}`).region === code);
        expect(countries).toHaveLength(250);

        const names = (intl: Pick<typeof Intl, 'DisplayNames'>) =>
            Object.fromEntries(
                LANGUAGES.map((locale) => {
                    const name = new intl.DisplayNames([locale], { type: 'region' });
                    return [locale, Object.fromEntries(countries.map((c) => [c, name.of(c)]))];
                }),
            );
        await expect(`${JSON.stringify(names(server), null, 4)}\n`).toMatchFileSnapshot(
            './georgian-kazakh-countries.json',
        );
        expect(names(Intl)).toEqual(names(server));
        const inGeorgian = new Intl.DisplayNames('ka', { type: 'region' });
        expect([inGeorgian.of('ro'), inGeorgian.of('ZY')]).toEqual(['რუმინეთი', 'ZY']);
    });

    it.each(LANGUAGES)('in every list of names: %s', (locale) => {
        const server = suppliedChrome();
        const browser = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });
        const own = new server.ListFormat(locale, { style: 'long', type: 'conjunction' });
        for (const names of [[], ['Ana'], ['Ana', 'Ion'], ['Ana', 'Ion', 'Vlad'], [...'abcd']]) {
            expect(browser.format(names)).toBe(own.format(names));
            expect(browser.formatToParts(names)).toEqual(own.formatToParts(names));
        }
    });
});

describe('everything else', () => {
    it('reaches next-intl: its formatter, and the numbers inside a text', () => {
        suppliedChrome();
        const format = createFormatter({ locale: 'ka', timeZone: 'Europe/Bucharest' });
        expect(format.number(18440)).toBe('18\u00a0440');
        expect(format.dateTime(friday, { dateStyle: 'medium' })).toBe('11 დეკ. 2026');

        const messages = {
            found: '{count, plural, one {# ამოცანა} other {# ამოცანა}}',
            expected: '{rows, number}',
        };
        const t = createTranslator({ locale: 'ka', messages });
        expect(t('found', { count: 12345 })).toBe('12\u00a0345 ამოცანა');
        expect(t('expected', { rows: 12345 })).toBe('12\u00a0345');
    });

    it('leaves the other languages as they were', () => {
        const server = suppliedChrome();
        const written = (intl: Pick<typeof Intl, keyof typeof server>, locale?: string) => [
            new intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'long' }).format(
                friday,
            ),
            new intl.NumberFormat(locale, { notation: 'compact' }).format(12345.6),
            new intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day'),
            new intl.ListFormat(locale).format(['a', 'b', 'c']),
            new intl.DisplayNames(locale, { type: 'region' }).of('RO'),
        ];
        const others = SUPPORTED_LOCALES.filter((locale) => locale !== 'ka' && locale !== 'kk');
        expect(others).toHaveLength(28);
        for (const locale of [...others, undefined]) {
            expect(written(Intl, locale)).toEqual(written(server, locale));
        }
    });

    it('leaves to the browser what it does not spell out', () => {
        answerAsChrome();
        const asked = () => [
            new Intl.DateTimeFormat('ka', { weekday: 'long' }).format(friday),
            new Intl.DateTimeFormat('ka', { dateStyle: 'full' }).format(friday),
            new Intl.DateTimeFormat('ka', { timeStyle: 'long' }).format(friday),
            new Intl.DateTimeFormat('ka', { month: 'narrow' }).format(friday),
            new Intl.DateTimeFormat('ka', { timeStyle: 'short', hour12: true }).format(friday),
            new Intl.NumberFormat('ka', { notation: 'compact' }).format(1234),
            new Intl.NumberFormat('ka', { style: 'currency', currency: 'GEL' }).format(5),
            new Intl.RelativeTimeFormat('ka', { style: 'narrow' }).format(5, 'day'),
            new Intl.ListFormat('ka', { type: 'disjunction' }).format(['a', 'b']),
            new Intl.DisplayNames('ka', { type: 'language' }).of('ro'),
        ];
        const before = asked();
        supplyGeorgianAndKazakh();
        expect(asked()).toEqual(before);
    });

    it('understands a region and a list of languages, as Intl does', () => {
        suppliedChrome();
        const day = { dateStyle: 'medium', ...inRomania } as const;
        expect(new Intl.DateTimeFormat('ka-GE', day).format(friday)).toBe('11 დეკ. 2026');
        expect(new Intl.DateTimeFormat(['kk', 'en'], day).format(friday)).toBe('2026 ж. 11 жел.');
        expect(new Intl.DateTimeFormat(['en', 'kk'], day).format(friday)).toBe('Dec 11, 2026');
    });

    it('gives formatters that are still the kind they were', () => {
        suppliedChrome();
        expect(new Intl.DateTimeFormat('ka')).toBeInstanceOf(Intl.DateTimeFormat);
        expect(Intl.NumberFormat.supportedLocalesOf(['ro', 'en'])).toEqual(['ro', 'en']);
        expect(new Intl.DateTimeFormat('ka', inRomania).resolvedOptions().timeZone).toBe(
            'Europe/Bucharest',
        );
    });

    it('changes nothing where both languages are known, as on the server', () => {
        const { DateTimeFormat, DisplayNames, ListFormat, NumberFormat, RelativeTimeFormat } = Intl;
        supplyGeorgianAndKazakh();
        expect(Intl).toMatchObject({
            DateTimeFormat,
            DisplayNames,
            ListFormat,
            NumberFormat,
            RelativeTimeFormat,
        });
    });

    it('is added once, however often it is asked for', () => {
        suppliedChrome();
        const { DateTimeFormat } = Intl;
        supplyGeorgianAndKazakh();
        expect(Intl.DateTimeFormat).toBe(DateTimeFormat);
    });
});

/** The site's code that draws pages, and the shared code behind it. */
describe('the site asks for nothing that only the browser could answer', () => {
    const sources = ['app', 'components', 'hooks', 'lib'].flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: 'utf8' })
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|__tests__/.test(file))
            .map((file) => join(folder, file))
            // Written by the server only, or for developers.
            .filter((file) => !/^lib\/(seo\/|i18n-coverage-report)/.test(file)),
    );
    const using = (pattern: RegExp) =>
        sources.filter((file) => pattern.test(readFileSync(file, 'utf8')));

    it('finds the code', () => {
        expect(using(/new Intl\.DateTimeFormat\(locale/).length).toBeGreaterThan(20);
    });

    it('goes through Intl or next-intl: toLocaleString does not know the two languages', () => {
        expect(using(/\.toLocale(?:Date|Time)?String\(/)).toEqual([]);
    });

    it('needs no day of the week, era, part of the day or name of a time zone', () => {
        const missing =
            /\b(?:weekday|era|dayPeriod|fractionalSecondDigits|timeZoneName): *['"\d]|dateStyle: *'full'|timeStyle: *'(?:full|long)'/;
        expect(using(missing)).toEqual([]);
    });
});
