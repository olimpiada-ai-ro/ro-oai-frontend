import countries from './georgian-kazakh-countries.json';

/**
 * Georgian and Kazakh for a browser that cannot write them. Chrome has no Georgian formats, so
 * `Intl` answers in the browser's own language ("December 11, 2026", "2 days ago", "1,234.5",
 * "Romania"), and only bare patterns for Kazakh ("2026 M12 11", "-2 d"). Node and Safari know both, so a
 * text that came right from the server also changed under the reader's eyes while the page
 * loaded.
 *
 * `supplyGeorgianAndKazakh` adds the two languages to the browser's own `Intl`. Whoever asks it
 * then gets them: every component, and next-intl for the numbers inside a text. Only Georgian
 * and Kazakh pages load this file, see `components/georgian-kazakh-formats.tsx`.
 *
 * The words and patterns are those of Unicode CLDR, and the tests hold them against what Node
 * writes. What the site does not ask for stays as the browser has it: days of the week, names
 * of time zones, currencies, units and short forms ("1K").
 */
const LANGUAGES = ['ka', 'kk'] as const;
type Language = (typeof LANGUAGES)[number];

type Unit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';

type Words = {
    /** January first. */
    months: readonly string[];
    shortMonths: readonly string[];
    /**
     * Dates by style, or by the fields in them, in CLDR's letters: MMM is a short month, MMMM a
     * long one, LLLL a long one with a capital letter.
     */
    dates: Readonly<Record<string, string>>;
    /** What follows a number of units: for a moment that has passed, and for one to come. */
    relative: Readonly<Record<Unit, readonly [passed: string, toCome: string]>>;
    /** What is said instead of a number: "yesterday". */
    named: Readonly<Partial<Record<Unit, Readonly<Record<number, string>>>>>;
    /** What joins two items, and what comes before the last of several. */
    and: readonly [two: string, several: string];
    /** A language all browsers have, with the same separators, groups and percent sign. */
    numbersAs: string;
};

const WORDS: Readonly<Record<Language, Words>> = {
    ka: {
        months: 'იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'.split(
            ' ',
        ),
        shortMonths: 'იან თებ მარ აპრ მაი ივნ ივლ აგვ სექ ოქტ ნოე დეკ'.split(' '),
        dates: {
            short: 'dd.MM.yy',
            medium: 'd MMM. y',
            long: 'd MMMM, y',
            yMd: 'd.M.y',
            yMMMd: 'd MMM. y',
            yMMMMd: 'd MMMM, y',
            yM: 'M.y',
            yMMM: 'MMM. y',
            yMMMM: 'MMMM, y',
            Md: 'd.M',
            MMMd: 'd MMM',
            MMMMd: 'd MMMM',
            MMM: 'MMM',
            MMMM: 'MMMM',
        },
        relative: {
            second: ['წამის წინ', 'წამში'],
            minute: ['წუთის წინ', 'წუთში'],
            hour: ['საათის წინ', 'საათში'],
            day: ['დღის წინ', 'დღეში'],
            week: ['კვირის წინ', 'კვირაში'],
            month: ['თვის წინ', 'თვეში'],
            quarter: ['კვარტალის წინ', 'კვარტალში'],
            year: ['წლის წინ', 'წელიწადში'],
        },
        named: {
            second: { 0: 'ახლა' },
            minute: { 0: 'ამ წუთში' },
            hour: { 0: 'ამ საათში' },
            day: { [-2]: 'გუშინწინ', [-1]: 'გუშინ', 0: 'დღეს', 1: 'ხვალ', 2: 'ზეგ' },
            week: { [-1]: 'გასულ კვირაში', 0: 'ამ კვირაში', 1: 'მომავალ კვირაში' },
            month: { [-1]: 'გასულ თვეს', 0: 'ამ თვეში', 1: 'მომავალ თვეს' },
            quarter: { [-1]: 'გასულ კვარტალში', 0: 'ამ კვარტალში', 1: 'შემდეგ კვარტალში' },
            year: { [-1]: 'გასულ წელს', 0: 'ამ წელს', 1: 'მომავალ წელს' },
        },
        and: [' და ', ' და '],
        numbersAs: 'bg',
    },
    kk: {
        months: 'қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан'.split(
            ' ',
        ),
        shortMonths: 'қаң. ақп. нау. сәу. мам. мау. шіл. там. қыр. қаз. қар. жел.'.split(' '),
        dates: {
            short: 'dd.MM.yy',
            medium: 'y ж. dd MMM',
            long: 'y ж. d MMMM',
            yMd: 'dd.MM.y',
            yMMMd: 'y ж. d MMM',
            yMMMMd: 'y ж. d MMMM',
            yM: 'MM.y',
            yMMM: 'y ж. MMM',
            yMMMM: 'y ж. MMMM',
            Md: 'dd.MM',
            MMMd: 'd MMM',
            MMMMd: 'd MMMM',
            MMM: 'MMM',
            MMMM: 'LLLL',
        },
        relative: {
            second: ['секунд бұрын', 'секундтан кейін'],
            minute: ['минут бұрын', 'минуттан кейін'],
            hour: ['сағат бұрын', 'сағаттан кейін'],
            day: ['күн бұрын', 'күннен кейін'],
            week: ['апта бұрын', 'аптадан кейін'],
            month: ['ай бұрын', 'айдан кейін'],
            quarter: ['тоқсан бұрын', 'тоқсаннан кейін'],
            year: ['жыл бұрын', 'жылдан кейін'],
        },
        named: {
            second: { 0: 'қазір' },
            minute: { 0: 'осы минут' },
            hour: { 0: 'осы сағат' },
            day: { [-2]: 'алдыңгүні', [-1]: 'кеше', 0: 'бүгін', 1: 'ертең', 2: 'бүрсігүні' },
            week: { [-1]: 'өткен апта', 0: 'осы апта', 1: 'келесі апта' },
            month: { [-1]: 'өткен ай', 0: 'осы ай', 1: 'келесі ай' },
            quarter: { [-1]: 'өткен тоқсан', 0: 'осы тоқсан', 1: 'келесі тоқсан' },
            year: { [-1]: 'былтырғы жыл', 0: 'биылғы жыл', 1: 'келесі жыл' },
        },
        and: [' және ', ', '],
        numbersAs: 'uk',
    },
};

const MONTH_LETTERS: Readonly<Record<string, string>> = {
    numeric: 'M',
    '2-digit': 'M',
    short: 'MMM',
    long: 'MMMM',
};

/** The pattern of a date, by its style or by the fields asked for; undefined if it is not here. */
function datePattern(
    dates: Words['dates'],
    { dateStyle, year, month, day }: Intl.DateTimeFormatOptions,
): string | undefined {
    if (dateStyle) return dates[dateStyle];
    if (!year && !month && !day) return dates.yMd;

    const fields = `${year ? 'y' : ''}${month ? MONTH_LETTERS[month] : ''}${day ? 'd' : ''}`;
    const widths: Readonly<Record<string, string | undefined>> = { y: year, M: month, d: day };
    return dates[fields]?.replace(/\b[yMd]\b/g, (letter) =>
        widths[letter] === '2-digit' ? letter + letter : letter,
    );
}

// Each of these gives the methods to put in place of the browser's, or null to leave it all to
// the browser.

function dateTimeFormat(
    language: Language,
    options: Intl.DateTimeFormatOptions,
): Partial<Intl.DateTimeFormat> | null {
    const { dateStyle, year, month, day, ...rest } = options;
    const { timeStyle, hour, minute, second, timeZone, ...unknown } = rest;
    if (Object.values(unknown).some(Boolean)) return null;
    if (timeStyle === 'full' || timeStyle === 'long') return null;

    const { dates, months, shortMonths } = WORDS[language];
    const hasDate = Boolean(dateStyle || year || month || day);
    const hasTime = Boolean(timeStyle || hour || minute || second);
    const pattern = hasDate || !hasTime ? datePattern(dates, options) : '';
    if (pattern === undefined) return null;

    // The browser finds the day in the time zone asked for, and writes the time itself: both
    // languages write 17:40 as Ukrainian does.
    const numbers = new Intl.DateTimeFormat('en-US', { timeZone });
    const time = hasTime
        ? new Intl.DateTimeFormat('uk', { timeStyle, hour, minute, second, timeZone })
        : null;
    const twoDigits = (value: number) => String(value % 100).padStart(2, '0');

    return {
        format(date) {
            const parts = numbers.formatToParts(date);
            const [y, M, d] = ['year', 'month', 'day'].map((type) =>
                Number(parts.find((part) => part.type === type)?.value),
            );
            const fields: Readonly<Record<string, string | number>> = {
                y,
                yy: twoDigits(y),
                M,
                MM: twoDigits(M),
                MMM: shortMonths[M - 1],
                MMMM: months[M - 1],
                LLLL: months[M - 1].replace(/^./, (letter) => letter.toUpperCase()),
                d,
                dd: twoDigits(d),
            };
            const written = pattern.replace(/[A-Za-z]+/g, (field) => String(fields[field]));
            return [written, time?.format(date)].filter(Boolean).join(', ');
        },
    };
}

function relativeTimeFormat(
    language: Language,
    { numeric, style }: Intl.RelativeTimeFormatOptions,
): Partial<Intl.RelativeTimeFormat> | null {
    if (style && style !== 'long') return null;

    const { named, relative } = WORDS[language];
    const number = new Intl.NumberFormat(language);
    return {
        format(value, unit) {
            const one = unit.replace(/s$/, '') as Unit;
            const name = numeric === 'auto' ? named[one]?.[value] : undefined;
            const [passed, toCome] = relative[one];
            const hasPassed = value < 0 || Object.is(value, -0);
            return name ?? `${number.format(Math.abs(value))} ${hasPassed ? passed : toCome}`;
        },
    };
}

function listFormat(
    language: Language,
    { type }: Intl.ListFormatOptions,
): Partial<Intl.ListFormat> | null {
    if (type && type !== 'conjunction') return null;

    const [two, several] = WORDS[language].and;
    const formatToParts: Intl.ListFormat['formatToParts'] = (list) => {
        const items = [...list];
        return items.flatMap((value, index) => {
            const element = { type: 'element' as const, value };
            if (index === 0) return [element];
            const isLast = index === items.length - 1;
            const before = items.length === 2 ? two : isLast ? several : ', ';
            return [{ type: 'literal' as const, value: before }, element];
        });
    };
    return {
        formatToParts,
        format: (list) =>
            formatToParts(list)
                .map(({ value }) => value)
                .join(''),
    };
}

function numberFormat(
    language: Language,
    options: Intl.NumberFormatOptions,
): Partial<Intl.NumberFormat> | null {
    const { notation = 'standard', style } = options;
    if (notation !== 'standard' || style === 'currency' || style === 'unit') return null;

    const { format } = new Intl.NumberFormat(WORDS[language].numbersAs, options);
    return { format };
}

function displayNames(
    language: Language,
    { type, style }: Intl.DisplayNamesOptions,
): Partial<Intl.DisplayNames> | null {
    if (type !== 'region' || (style && style !== 'long')) return null;

    const names: Readonly<Record<string, string>> = countries[language];
    // As the browser does, a code without a name stands for itself.
    return { of: (code) => names[code.toUpperCase()] ?? code };
}

const SUPPLIED = {
    DateTimeFormat: dateTimeFormat,
    DisplayNames: displayNames,
    ListFormat: listFormat,
    NumberFormat: numberFormat,
    RelativeTimeFormat: relativeTimeFormat,
};

/** Adds the two languages to the browser's `Intl`, unless it knows them already. */
export function supplyGeorgianAndKazakh(): void {
    const january = Date.UTC(2026, 0, 15);
    const missing = LANGUAGES.filter((language) => {
        const month = new Intl.DateTimeFormat(language, { month: 'long' }).format(january);
        return month.toLowerCase() !== WORDS[language].months[0];
    });
    if (missing.length === 0) return;

    for (const name of Object.keys(SUPPLIED) as (keyof typeof SUPPLIED)[]) {
        const Native = Intl[name] as new (locales?: unknown, options?: object) => object;
        const methodsFor = SUPPLIED[name] as (language: Language, options: object) => object | null;
        const value = new Proxy(Native, {
            // The browser's own formatter, and for the two languages some of its methods replaced.
            construct(_, [locales, options]) {
                const formatter = new Native(locales, options);
                const asked = String([locales].flat()[0]).split('-')[0];
                const language = missing.find((candidate) => candidate === asked);
                const methods = language && methodsFor(language, options ?? {});
                for (const [method, write] of Object.entries(methods ?? {})) {
                    Object.defineProperty(formatter, method, { value: write });
                }
                return formatter;
            },
        });
        Object.defineProperty(Intl, name, { configurable: true, writable: true, value });
    }
}
