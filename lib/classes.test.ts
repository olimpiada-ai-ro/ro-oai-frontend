import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

import {
    assignmentCompletion,
    forgetJoinToken,
    formatPoints,
    formatRomanianDate,
    formatRomanianDateTime,
    readJoinToken,
    rememberJoinToken,
    romanianDay,
    romanianDayEnd,
    studentName,
} from '@/lib/classes';
import { SUPPORTED_LOCALES } from '@/lib/types';

function memoryStorage(initial: Record<string, string> = {}) {
    const values = new Map(Object.entries(initial));
    return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
        removeItem: (key: string) => void values.delete(key),
    };
}

describe('class join tokens (T-16)', () => {
    it('reads the token from the address fragment', () => {
        expect(readJoinToken('#token=class_abc-DEF_123', null)).toBe('class_abc-DEF_123');
    });

    it('falls back to the token kept for this tab while the student signed in', () => {
        const storage = memoryStorage();
        rememberJoinToken('class_kept', storage);
        expect(readJoinToken('', storage)).toBe('class_kept');
        forgetJoinToken(storage);
        expect(readJoinToken('', storage)).toBeNull();
    });

    it('prefers the fragment over a token kept earlier', () => {
        const storage = memoryStorage({ 'class-join-token': 'class_old' });
        expect(readJoinToken('#token=class_new', storage)).toBe('class_new');
    });

    it('ignores anything that is not a class token', () => {
        expect(readJoinToken('#token=invite_abc', null)).toBeNull();
        expect(readJoinToken('#other=class_abc', null)).toBeNull();
        expect(readJoinToken(`#token=class_${'x'.repeat(300)}`, null)).toBeNull();
        expect(readJoinToken('', null)).toBeNull();
    });
});

describe('homework days in Romanian time (T-16)', () => {
    it('ends a winter day at 23:59 Romanian time, two hours ahead of UTC', () => {
        expect(romanianDayEnd('2026-12-10')).toBe('2026-12-10T21:59:00.000Z');
    });

    it('ends a summer day at 23:59 Romanian time, three hours ahead of UTC', () => {
        expect(romanianDayEnd('2027-06-15')).toBe('2027-06-15T20:59:00.000Z');
    });

    it('uses the new offset on the days the clocks change', () => {
        // 28 March 2027: clocks go forward at 03:00, so the evening is already UTC+3.
        expect(romanianDayEnd('2027-03-28')).toBe('2027-03-28T20:59:00.000Z');
        // 31 October 2027: clocks go back at 04:00, so the evening is UTC+2.
        expect(romanianDayEnd('2027-10-31')).toBe('2027-10-31T21:59:00.000Z');
    });

    it('rejects what is not a real day', () => {
        expect(romanianDayEnd('2027-02-30')).toBeNull();
        expect(romanianDayEnd('10.12.2026')).toBeNull();
        expect(romanianDayEnd('')).toBeNull();
    });

    it('names the Romanian day of an instant, also some days ahead', () => {
        // 22:30 UTC on 4 December is already 5 December in Romania.
        const late = new Date('2026-12-04T22:30:00Z');
        expect(romanianDay(late)).toBe('2026-12-05');
        expect(romanianDay(late, 7)).toBe('2026-12-12');
    });

    it('shows a due time in Romanian time whatever the device zone', () => {
        expect(formatRomanianDateTime('2026-12-10T21:59:00.000Z', 'ro')).toContain('23:59');
        expect(formatRomanianDateTime('not a date', 'ro')).toBe('');
    });
});

describe('dates and points on class, theory and academy pages', () => {
    const written = (locale: string) => [
        formatRomanianDate('2026-12-10T22:30:00.000Z', locale),
        formatRomanianDateTime('2026-12-10T21:59:00.000Z', locale),
        formatPoints(12345.678, locale),
    ];

    it('stay as they were in Romanian and in English', () => {
        expect(written('ro')).toEqual(['11 dec. 2026', '10 dec. 2026, 23:59', '12.345,68']);
        expect(written('en')).toEqual(['11 Dec 2026', '10 Dec 2026, 23:59', '12,345.68']);
    });

    it.each([
        ['de', '11. Dez. 2026', '10. Dez. 2026, 23:59', '12.345,68'],
        ['uk', '11 груд. 2026 р.', '10 груд. 2026 р., 23:59', '12\u00a0345,68'],
        ['pt', '11 de dez. de 2026', '10 de dez. de 2026, 23:59', '12.345,68'],
        ['lt', '2026-12-11', '2026-12-10 23:59', '12\u00a0345,68'],
        ['ka', '11 დეკ. 2026', '10 დეკ. 2026, 23:59', '12\u00a0345,68'],
        ['kk', '2026 ж. 11 жел.', '2026 ж. 10 жел., 23:59', '12\u00a0345,68'],
        ['zh-CN', '2026年12月11日', '2026年12月10日 23:59', '12,345.68'],
        ['he', '11 בדצמ׳ 2026', '10 בדצמ׳ 2026, 23:59', '12,345.68'],
    ])('are written as %s readers write them, in Romanian time', (locale, ...expected) => {
        expect(written(locale)).toEqual(expected);
    });

    it.each(SUPPORTED_LOCALES)('follow the conventions of the language: %s', (locale) => {
        // Arabic with the Latin digits that the rest of the page has.
        const own = { ro: 'ro-RO', en: 'en-GB', ar: 'ar-u-nu-latn' }[locale as string] ?? locale;
        const day = new Date('2026-05-03T21:30:00.000Z');
        const date = { day: 'numeric', month: 'short', year: 'numeric' } as const;
        const inRomania = { ...date, timeZone: 'Europe/Bucharest' };
        expect(formatRomanianDate(day.toISOString(), locale)).toBe(
            new Intl.DateTimeFormat(own, inRomania).format(day),
        );
        expect(formatRomanianDateTime(day.toISOString(), locale)).toBe(
            new Intl.DateTimeFormat(own, {
                ...inRomania,
                hour: '2-digit',
                minute: '2-digit',
            }).format(day),
        );
        expect(formatPoints(1234.5, locale)).toBe(new Intl.NumberFormat(own).format(1234.5));
    });

    it('say nothing for what is not a date', () => {
        expect(formatRomanianDate('not a date', 'de')).toBe('');
    });
});

describe('the teacher dashboard helpers (T-16)', () => {
    it('shows the real name when the student gave one, family name first', () => {
        expect(studentName({ firstName: 'Ana', lastName: 'Ionescu', username: 'ana' })).toBe(
            'Ionescu Ana',
        );
        expect(studentName({ firstName: null, lastName: null, username: 'ana' })).toBe('ana');
        expect(studentName({ firstName: ' ', lastName: '', username: 'ana' })).toBe('ana');
    });

    it('counts who started, finished and finished in time', () => {
        const assignment = { id: 7, problemCount: 3 };
        const progress = (solved: number, solvedOnTime: number, attempted: number) => ({
            assignments: [{ assignmentId: 7, solved, solvedOnTime, attempted }],
        });
        expect(
            assignmentCompletion(assignment, [
                progress(3, 3, 3),
                progress(3, 2, 3),
                progress(1, 1, 2),
                progress(0, 0, 0),
                { assignments: [] },
            ]),
        ).toEqual({ finished: 2, onTime: 1, started: 3 });
    });

    it('never calls an empty set finished', () => {
        expect(
            assignmentCompletion({ id: 7, problemCount: 0 }, [
                { assignments: [{ assignmentId: 7, solved: 0, solvedOnTime: 0, attempted: 0 }] },
            ]),
        ).toEqual({ finished: 0, onTime: 0, started: 0 });
    });

    it('formats season points with at most two decimals', () => {
        expect(formatPoints(1234.5, 'en')).toBe('1,234.5');
        expect(formatPoints(87.456, 'en')).toBe('87.46');
        expect(formatPoints(100, 'ro')).toBe('100');
    });
});
