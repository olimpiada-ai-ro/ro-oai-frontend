import { afterEach, describe, it, expect, vi } from 'vitest';
import {
    formatDate,
    formatShortDate,
    formatMediumDate,
    formatLongDate,
    formatDateTime,
    formatTime,
    formatNumber,
    formatInteger,
    formatDecimal,
    formatPercent,
    formatScore,
    formatShortScore,
    getPluralCategory,
    pluralize,
    formatPlural,
    formatFileSize,
    formatDuration,
} from '../i18n-formatting';
import { supplyGeorgianAndKazakh } from '../georgian-kazakh-intl';
import { SUPPORTED_LOCALES, type Locale } from '../types';
import { answerAsChrome } from './chrome-intl';

describe('i18n-formatting', () => {
    const testDate = new Date('2024-01-15T14:30:00Z');

    describe('Date Formatting', () => {
        it('should format dates in English', () => {
            const result = formatShortDate(testDate, 'en');
            expect(result).toBeTruthy();
            expect(typeof result).toBe('string');
        });

        it('should format dates in Romanian', () => {
            const result = formatShortDate(testDate, 'ro');
            expect(result).toBeTruthy();
            expect(typeof result).toBe('string');
        });

        it('should format medium dates', () => {
            const enResult = formatMediumDate(testDate, 'en');
            const roResult = formatMediumDate(testDate, 'ro');
            expect(enResult).toBeTruthy();
            expect(roResult).toBeTruthy();
        });

        it('should format long dates', () => {
            const enResult = formatLongDate(testDate, 'en');
            const roResult = formatLongDate(testDate, 'ro');
            expect(enResult).toBeTruthy();
            expect(roResult).toBeTruthy();
        });

        it('should format date with time', () => {
            const result = formatDateTime(testDate, 'en');
            expect(result).toBeTruthy();
        });

        it('should format time only', () => {
            const result = formatTime(testDate, 'en');
            expect(result).toBeTruthy();
        });

        it('should handle invalid dates gracefully', () => {
            const result = formatDate('invalid', 'en');
            expect(result).toBe('invalid');
        });
    });

    describe('Dates and times in each language of the site', () => {
        // Set by the machine's own clock, so that its time zone does not matter.
        const afternoon = new Date(2026, 11, 11, 17, 40);
        const morning = new Date(2026, 0, 5, 7, 4);

        /** Each way the site writes a date: short date, time, both, long date. */
        const written = (date: Date, locale: Locale) => [
            formatShortDate(date, locale),
            formatTime(date, locale),
            formatDateTime(date, locale),
            formatLongDate(date, locale),
        ];

        /** What a browser's own `Intl` writes in those four places. */
        const asIntlWrites = (date: Date, locale: string) =>
            (
                [
                    { dateStyle: 'short' },
                    { timeStyle: 'short' },
                    { dateStyle: 'short', timeStyle: 'short' },
                    { dateStyle: 'long' },
                ] as const
            ).map((options) => new Intl.DateTimeFormat(locale, options).format(date));

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it('keeps Romanian and English as they always were', () => {
            expect(written(afternoon, 'ro')).toEqual([
                '11.12.2026',
                '17:40',
                '11.12.2026, 17:40',
                '11 decembrie 2026',
            ]);
            expect(written(afternoon, 'ro')).toEqual(asIntlWrites(afternoon, 'ro-RO'));
            expect(formatShortDate(afternoon, 'en')).toBe('12/11/26');
            expect(written(afternoon, 'en')).toEqual(asIntlWrites(afternoon, 'en-US'));
        });

        it.each([
            ['de', '11.12.26', '17:40', '11.12.26, 17:40', '11. Dezember 2026'],
            ['fr', '11/12/2026', '17:40', '11/12/2026 17:40', '11 décembre 2026'],
            ['sv', '2026-12-11', '17:40', '2026-12-11 17:40', '11 december 2026'],
            ['zh-CN', '2026/12/11', '17:40', '2026/12/11 17:40', '2026年12月11日'],
            ['he', '11.12.2026', '17:40', '11.12.2026, 17:40', '11 בדצמבר 2026'],
        ] as const)('writes %s the way its readers do', (locale, ...expected) => {
            expect(written(afternoon, locale)).toEqual(expected);
        });

        it.each(SUPPORTED_LOCALES.filter((locale) => locale !== 'en'))(
            'does not write %s in the American format',
            (locale) => {
                const american = written(afternoon, 'en');
                written(afternoon, locale).forEach((text, place) => {
                    expect(text).not.toBe(american[place]);
                    expect(text).not.toMatch(/\b[AP]M\b/u);
                });
            },
        );

        it.each(SUPPORTED_LOCALES)(
            'leaves the format of %s to its own Intl conventions',
            (locale) => {
                const own = { en: 'en-US', ar: 'ar-u-nu-latn' }[locale as string] ?? locale;
                expect(written(afternoon, locale)).toEqual(asIntlWrites(afternoon, own));
                expect(written(morning, locale)).toEqual(asIntlWrites(morning, own));
            },
        );

        it('reads day, month, year in Arabic, with the digits of the rest of the page', () => {
            // As in a browser whose Arabic has its own digits unless asked otherwise.
            const { DateTimeFormat } = Intl;
            vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locale, options) {
                return new DateTimeFormat(locale === 'ar' ? 'ar-EG' : locale, options);
            });
            expect(new Intl.DateTimeFormat('ar', { dateStyle: 'short' }).format(afternoon)).toMatch(
                /^١١/u,
            );

            const withoutMarks = formatShortDate(afternoon, 'ar').replace(/\p{Cf}/gu, '');
            expect(withoutMarks).toBe('11/12/2026');
            expect(formatTime(afternoon, 'ar')).toMatch(/^5:40\sم$/u);
        });

        describe('Georgian and Kazakh, which Chrome cannot write', () => {
            it.each([
                ['ka', '11.12.26', '17:40', '11.12.26, 17:40', '11 დეკემბერი, 2026'],
                ['kk', '11.12.26', '17:40', '11.12.26, 17:40', '2026 ж. 11 желтоқсан'],
            ] as const)('are written all the same on their pages: %s', (locale, ...expected) => {
                answerAsChrome();
                expect(written(afternoon, locale)).not.toEqual(expected);
                supplyGeorgianAndKazakh();
                expect(written(afternoon, locale)).toEqual(expected);
            });

            it('name all twelve months, in order', () => {
                answerAsChrome();
                supplyGeorgianAndKazakh();
                const months = (locale: Locale) =>
                    Array.from({ length: 12 }, (_, month) =>
                        formatLongDate(new Date(2026, month, 5), locale).replace(
                            /[\d\s.,]|ж\./gu,
                            '',
                        ),
                    );
                expect(months('ka').join(' ')).toBe(
                    'იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი',
                );
                expect(months('kk').join(' ')).toBe(
                    'қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан',
                );
            });
        });
    });

    describe('Number Formatting', () => {
        it('should format integers with thousands separators', () => {
            const enResult = formatInteger(1234567, 'en');
            const roResult = formatInteger(1234567, 'ro');

            // English uses commas, Romanian uses dots
            expect(enResult).toContain('1');
            expect(roResult).toContain('1');
        });

        it('should format decimals with specified precision', () => {
            const result = formatDecimal(123.456, 'en', 2);
            expect(result).toContain('123');
        });

        it('should follow the language in numbers too', () => {
            expect(formatDecimal(1234.5, 'en')).toBe('1,234.50');
            expect(formatDecimal(1234.5, 'ro')).toBe('1.234,50');
            expect(formatDecimal(1234.5, 'de')).toBe('1.234,50');
        });

        it('should format percentages', () => {
            const result = formatPercent(75, 'en');
            expect(result).toContain('75');
            expect(result).toContain('%');
        });

        describe('scores', () => {
            // Every score a problem can give: the API sends at most two decimals.
            const scores = Array.from({ length: 10001 }, (_, i) => i / 100);
            const POINT: Locale[] = ['en', 'zh-CN', 'ar', 'he'];
            const COMMA = SUPPORTED_LOCALES.filter((locale) => !POINT.includes(locale));

            it('have a comma in 26 of the 30 languages', () => {
                expect(COMMA).toHaveLength(26);
                for (const locale of COMMA) {
                    expect(formatScore(92.5, locale), locale).toBe('92,50');
                    expect(formatShortScore(92.5, locale), locale).toBe('92,5');
                    expect(formatShortScore(100, locale), locale).toBe('100');
                }
                for (const locale of POINT) {
                    expect(formatScore(92.5, locale), locale).toBe('92.50');
                    expect(formatShortScore(92.5, locale), locale).toBe('92.5');
                }
            });

            it('are in English what JavaScript writes, to the last digit', () => {
                expect(scores.map((score) => formatScore(score, 'en'))).toEqual(
                    scores.map((score) => score.toFixed(2)),
                );
                expect(scores.map((score) => formatShortScore(score, 'en'))).toEqual(
                    scores.map(String),
                );
                // The points of a leader, as a screen reader gets them.
                expect(formatShortScore(10844.32, 'en')).toBe('10844.32');
            });

            it('keep their digits in Romanian', () => {
                expect(scores.map((score) => formatScore(score, 'ro'))).toEqual(
                    scores.map((score) => score.toFixed(2).replace('.', ',')),
                );
                expect(scores.map((score) => formatShortScore(score, 'ro'))).toEqual(
                    scores.map((score) => String(score).replace('.', ',')),
                );
            });

            it.each(['ka', 'kk'] as const)('are in Chrome what the server wrote: %s', (locale) => {
                const some = scores.filter((_, i) => i % 13 === 0);
                const written = () =>
                    some.map((score) => [
                        formatScore(score, locale),
                        formatShortScore(score, locale),
                    ]);
                const byTheServer = written();
                answerAsChrome();
                expect(written()).not.toEqual(byTheServer);
                supplyGeorgianAndKazakh();
                expect(written()).toEqual(byTheServer);
            });
        });

        it('should handle invalid numbers gracefully', () => {
            const result = formatNumber(NaN, 'en');
            expect(result).toBe('NaN');
        });
    });

    describe('Pluralization', () => {
        describe('English pluralization', () => {
            it('should return "one" for count of 1', () => {
                expect(getPluralCategory(1, 'en')).toBe('one');
            });

            it('should return "other" for count of 0', () => {
                expect(getPluralCategory(0, 'en')).toBe('other');
            });

            it('should return "other" for count > 1', () => {
                expect(getPluralCategory(5, 'en')).toBe('other');
            });
        });

        describe('Romanian pluralization', () => {
            it('should return "one" for count of 1', () => {
                expect(getPluralCategory(1, 'ro')).toBe('one');
            });

            it('should return "few" for count of 0', () => {
                expect(getPluralCategory(0, 'ro')).toBe('few');
            });

            it('should return "few" for counts 2-19', () => {
                expect(getPluralCategory(2, 'ro')).toBe('few');
                expect(getPluralCategory(15, 'ro')).toBe('few');
                expect(getPluralCategory(19, 'ro')).toBe('few');
            });

            it('should return "other" for count of 20+', () => {
                expect(getPluralCategory(20, 'ro')).toBe('other');
                expect(getPluralCategory(100, 'ro')).toBe('other');
            });
        });

        it('should pluralize correctly in English', () => {
            const options = { one: 'problem', other: 'problems' };

            expect(pluralize(1, 'en', options)).toBe('problem');
            expect(pluralize(5, 'en', options)).toBe('problems');
        });

        it('should pluralize correctly in Romanian', () => {
            const options = {
                one: 'problemă',
                few: 'probleme',
                other: 'de probleme',
            };

            expect(pluralize(1, 'ro', options)).toBe('problemă');
            expect(pluralize(5, 'ro', options)).toBe('probleme');
            expect(pluralize(20, 'ro', options)).toBe('de probleme');
        });

        it('should format plural with count', () => {
            const options = { one: 'problem', other: 'problems' };
            const result = formatPlural(5, 'en', options);

            expect(result).toContain('5');
            expect(result).toContain('problems');
        });
    });

    describe('Utility Formatters', () => {
        it('should format file sizes', () => {
            expect(formatFileSize(0, 'en')).toContain('0');
            expect(formatFileSize(1024, 'en')).toContain('KB');
            expect(formatFileSize(1048576, 'en')).toContain('MB');
        });

        it('should format durations', () => {
            const oneSecond = 1000;
            const oneMinute = 60 * 1000;
            const oneHour = 60 * 60 * 1000;
            const oneDay = 24 * 60 * 60 * 1000;

            expect(formatDuration(oneSecond, 'en')).toContain('second');
            expect(formatDuration(oneMinute, 'en')).toContain('minute');
            expect(formatDuration(oneHour, 'en')).toContain('hour');
            expect(formatDuration(oneDay, 'en')).toContain('day');
        });
    });
});
