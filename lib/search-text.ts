/**
 * Letters that Unicode does not take apart into a plain letter and a mark, and what people
 * type who have no key for them: "lotwa" for "Łotwa".
 */
const PLAIN_LETTERS: Record<string, string> = {
    ł: 'l',
    đ: 'd',
    ø: 'o',
    æ: 'ae',
    œ: 'oe',
    ß: 'ss',
    ı: 'i',
    '\u0629': '\u0647', // Arabic teh marbuta, a heh with two dots
    '\u0649': '\u064a', // Arabic alef maksura, a yeh without its dots
};

/**
 * Kazakh typed on a Russian keyboard. For Kazakh pages only: in Ukrainian "і" and "и" are two
 * letters, each with a key of its own.
 */
const PLAIN_KAZAKH_LETTERS: Record<string, string> = {
    ...PLAIN_LETTERS,
    ә: 'а',
    ғ: 'г',
    қ: 'к',
    ң: 'н',
    ө: 'о',
    ұ: 'у',
    ү: 'у',
    һ: 'х',
    і: 'и',
};

/**
 * Letters that people also type as two where their key is missing: "Oesterreich", "Madjarska".
 * Those for which that is the only way, æ, œ and ß, are among PLAIN_LETTERS.
 */
const LETTERS_TYPED_AS_TWO: Record<string, string> = {
    ä: 'ae',
    å: 'aa',
    đ: 'dj',
    ö: 'oe',
    ø: 'oe',
    ü: 'ue',
};
const TWO_LETTERS = new RegExp(Object.values(LETTERS_TYPED_AS_TWO).join('|'));

/**
 * Serbian is written in two scripts, letter for letter. The pages show the Cyrillic one, and
 * many people type the Latin one.
 */
const SERBIAN_LATIN_LETTERS: Record<string, string> = {
    а: 'a',
    б: 'b',
    в: 'v',
    г: 'g',
    д: 'd',
    ђ: 'đ',
    е: 'e',
    ж: 'ž',
    з: 'z',
    и: 'i',
    ј: 'j',
    к: 'k',
    л: 'l',
    љ: 'lj',
    м: 'm',
    н: 'n',
    њ: 'nj',
    о: 'o',
    п: 'p',
    р: 'r',
    с: 's',
    т: 't',
    ћ: 'ć',
    у: 'u',
    ф: 'f',
    х: 'h',
    ц: 'c',
    ч: 'č',
    џ: 'dž',
    ш: 'š',
};

/**
 * Signs that people leave out or type in another form: the apostrophe of "Вʼєтнам" and "צ׳כיה",
 * the dots of "S.U.A.", the double sign of "ארה״ב".
 */
const SILENT_SIGNS = /['‘’ʼ׳`´"“”„״.]/g;

function replaceLetters(text: string, replacements: Record<string, string>): string {
    return Array.from(text, (letter) => replacements[letter] ?? letter).join('');
}

/**
 * A text as a search compares it: in small plain letters, without marks and punctuation.
 * "franta" and "Franța" come out the same, and so do "etats unis" and "États-Unis".
 */
export function normalizeSearchText(value: string, locale: string): string {
    const letters = value
        .normalize('NFD')
        .replace(/\p{Mark}/gu, '')
        .toLocaleLowerCase(locale);

    return replaceLetters(letters, locale === 'kk' ? PLAIN_KAZAKH_LETTERS : PLAIN_LETTERS)
        .replace(SILENT_SIGNS, '')
        .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
        .trim();
}

/**
 * What a text is found by: itself, on Serbian pages its Latin spelling too ("srbija" finds
 * "Србија"), and if asked for each of them with two letters for one. What is typed stays in
 * its script, so a search in Cyrillic does not go by the English names.
 */
function getSearchForms(text: string, locale: string, withLettersAsTwo: boolean): string[] {
    const spellings = [text.normalize('NFC').toLocaleLowerCase(locale)];
    if (locale === 'sr') {
        spellings.push(replaceLetters(spellings[0], SERBIAN_LATIN_LETTERS));
    }
    if (withLettersAsTwo) {
        spellings.push(...spellings.map((each) => replaceLetters(each, LETTERS_TYPED_AS_TWO)));
    }

    return spellings.map((spelling) => normalizeSearchText(spelling, locale));
}

/**
 * The items that have what a person typed in one of their texts, in the order they came. An
 * empty search keeps them all. The list is always a new one, so it can be sorted in place.
 */
export function filterBySearch<Item>(
    items: readonly Item[],
    query: string,
    locale: string,
    textsOf: (item: Item) => readonly (string | undefined)[],
): Item[] {
    const wanted = normalizeSearchText(query, locale);
    // Only for a search that has two such letters itself, or "est" would find "Oesterreich".
    const withLettersAsTwo = TWO_LETTERS.test(wanted);

    return items.filter(
        (item) =>
            !wanted ||
            textsOf(item).some(
                (text) =>
                    text &&
                    getSearchForms(text, locale, withLettersAsTwo).some((form) =>
                        form.includes(wanted),
                    ),
            ),
    );
}
