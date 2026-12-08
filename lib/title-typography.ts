/**
 * How the site's large titles are set: which pieces of a title must stay on one line,
 * and how wide a title is, so that its size can follow the room it has.
 *
 * A title is never broken at a hyphen ("Pregătește-" / "te", "Winter-" / "Warmup"),
 * a number or a dash is never left alone on the next line ("ONIA" / "2027",
 * "Warmup" / "#1"), and a title's size comes down until its longest such piece fits.
 */

/** A piece of a title. A line may break between two units, never inside one. */
export type TitleUnit = {
    text: string;
    /** The unit holds a hyphen or a space that must not open a new line. */
    nowrap: boolean;
};

const HYPHENS = /[-\u2010\u2011]/;
/** A number, with the marks that belong to it: "2027", "#1", "1.", "2)", "№3". */
const NUMBER_TOKEN = /^[#\u2116]?\d+[.)]?$/;
/** Only punctuation, such as a dash between two parts of a name. */
const PUNCTUATION_TOKEN = /^[\p{P}\p{S}]+$/u;

/**
 * Splits a title into its units. A word with a hyphen is one unit. A number follows the
 * word before it ("ONIA 2027", "Warmup #1", "Ziua 1"), and so does a dash, so that a
 * line never starts with one.
 */
export function splitTitleUnits(title: string): TitleUnit[] {
    const tokens = title.split(/\s+/).filter(Boolean);
    const units: TitleUnit[] = [];

    for (const token of tokens) {
        const previous = units[units.length - 1];
        const followsPrevious =
            previous !== undefined &&
            (NUMBER_TOKEN.test(token) || PUNCTUATION_TOKEN.test(token)) &&
            // "2026 —" stays with "IOAI"; a second lone number would make the unit grow
            // without end in a title that is a list of numbers.
            previous.text.split(' ').length < 3;

        if (followsPrevious) {
            previous.text = `${previous.text} ${token}`;
            previous.nowrap = true;
        } else {
            units.push({ text: token, nowrap: HYPHENS.test(token) });
        }
    }

    return units;
}

/**
 * Advance widths of the display face (Unbounded at weight 640), in thousandths of an em,
 * measured in the browser without letter spacing. A letter with a diacritic is as wide as
 * its base letter.
 */
// prettier-ignore
const ADVANCES: Readonly<Record<string, number>> = {
    a: 812, b: 805, c: 747, d: 815, e: 723, f: 522, g: 805, h: 771, i: 309, j: 309,
    k: 734, l: 309, m: 1198, n: 780, o: 778, p: 806, q: 806, r: 546, s: 732, t: 556,
    u: 768, v: 760, w: 1133, x: 715, y: 767, z: 686, A: 948, B: 875, C: 925, D: 918,
    E: 789, F: 764, G: 958, H: 933, I: 339, J: 795, K: 863, L: 760, M: 1226, N: 966,
    O: 956, P: 808, Q: 956, R: 843, S: 833, T: 799, U: 875, V: 920, W: 1351, X: 860,
    Y: 894, Z: 802, '0': 918, '1': 511, '2': 827, '3': 833, '4': 846, '5': 800,
    '6': 851, '7': 745, '8': 886, '9': 851, ' ': 246, '-': 357, '\u2010': 357,
    '\u2011': 357, '\u2013': 647, '\u2014': 1186, '\u00b7': 294, '.': 293, ',': 295,
    ':': 322, ';': 325, '!': 316, '?': 711, '#': 852, '&': 934, '/': 298, '(': 357,
    ')': 357, "'": 268, '"': 493, '\u2019': 291, '+': 619, '@': 1040, '%': 1281, ß: 880,
    ł: 415, ø: 779, æ: 1255, đ: 815, а: 816, б: 794, в: 745, г: 561, д: 884, е: 730,
    ж: 1156, з: 708, и: 824, й: 824, к: 733, л: 824, м: 1009, н: 783, о: 787, п: 779,
    р: 810, с: 755, т: 660, у: 767, ф: 1280, х: 714, ц: 843, ч: 739, ш: 1165, щ: 1236,
    ъ: 777, ы: 981, ь: 694, э: 756, ю: 1082, я: 738, А: 948, Б: 836, В: 877, Г: 653,
    Д: 1057, Е: 789, Ж: 1392, З: 841, И: 976, Й: 976, К: 863, Л: 995, М: 1226, Н: 933,
    О: 962, П: 929, Р: 808, С: 930, Т: 812, У: 894, Ф: 1262, Х: 860, Ц: 1007, Ч: 879,
    Ш: 1355, Щ: 1441, Ъ: 950, Ы: 1120, Ь: 850, Э: 937, Ю: 1282, Я: 853,
};

const COMBINING_MARK = /\p{M}/u;
const NARROW_BASE = /^[ijlI]$/;
const WIDE_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const UPPERCASE = /\p{Lu}/u;

/** A mark above a thin letter (î, í, ï) needs more room than the letter alone. */
const NARROW_WITH_MARK = 400;
const UNKNOWN_UPPERCASE = 950;
const UNKNOWN_LOWERCASE = 820;
const FULL_WIDTH = 1000;

function advanceOf(character: string): number {
    const known = ADVANCES[character];
    if (known !== undefined) return known;

    const [base, ...marks] = [...character.normalize('NFD')];
    const baseAdvance = base === undefined ? undefined : ADVANCES[base];
    if (baseAdvance !== undefined && marks.every((mark) => COMBINING_MARK.test(mark))) {
        return marks.length > 0 && NARROW_BASE.test(base) ? NARROW_WITH_MARK : baseAdvance;
    }

    if (WIDE_SCRIPT.test(character)) return FULL_WIDTH;
    return UPPERCASE.test(character) ? UNKNOWN_UPPERCASE : UNKNOWN_LOWERCASE;
}

/** Room left for what the table cannot know: kerning and the browser's own rounding. */
const SAFETY = 1.03;

/**
 * The width of a text on one line in the display face, in em.
 *
 * @param tracking the title's letter spacing in em, such as -0.065
 */
export function estimateTitleEm(text: string, tracking = 0): number {
    let thousandths = 0;
    let characters = 0;

    for (const character of text.normalize('NFC')) {
        thousandths += advanceOf(character);
        characters += 1;
    }

    const em = thousandths / 1000 + characters * tracking;
    return Math.max(0, em) * SAFETY;
}

export type TitleMeasure = {
    units: TitleUnit[];
    /** The whole title on one line, in em. */
    lineEm: number;
    /** Its widest unit, in em: the title's size must let this one fit. */
    unitEm: number;
};

/** A title's units and widths, rounded for use in a style attribute. */
export function measureTitle(title: string, tracking = 0): TitleMeasure {
    const units = splitTitleUnits(title);
    const round = (value: number) => Math.round(value * 100) / 100;

    return {
        units,
        lineEm: round(estimateTitleEm(units.map((unit) => unit.text).join(' '), tracking)),
        unitEm: round(Math.max(0, ...units.map((unit) => estimateTitleEm(unit.text, tracking)))),
    };
}
