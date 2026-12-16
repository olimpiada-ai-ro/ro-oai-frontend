import { describe, expect, it } from 'vitest';

import { filterBySearch, normalizeSearchText } from './search-text';
import { SUPPORTED_LOCALES } from './types';

/** The names of every region Unicode knows, as the pages of a language show them. */
function regionNames(locale: string) {
    const alphabet = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    const codes = alphabet.flatMap((first) => alphabet.map((second) => first + second));
    const regions = new Intl.DisplayNames([locale], { type: 'region', fallback: 'none' });
    const names = codes.flatMap((code) => regions.of(code) ?? []);
    expect(names.length, locale).toBeGreaterThan(200);
    return names;
}

describe('normalizeSearchText', () => {
    it.each([
        ['ro', 'ȚĂRILE DE JOS', 'tarile de jos'],
        ['ro', 'Franţa', 'franta'], // the letter with a cedilla, from older keyboards
        ['pl', 'ŁOTWA', 'lotwa'],
        ['hr', 'Mađarska', 'madarska'],
        ['no', 'Østerrike', 'osterrike'],
        ['da', 'Ækvatorialguinea', 'aekvatorialguinea'],
        ['fr', 'Cœur', 'coeur'],
        ['de', 'Großbritannien', 'grossbritannien'],
        ['en', 'Kıbrıs', 'kibris'],
        ['ar', 'مكة', 'مكه'], // teh marbuta as heh
        ['ar', 'مصى', 'مصي'], // alef maksura as yeh
        ['kk', 'Өзбекстан Ғана', 'озбекстан гана'],
        ['kk', 'Құрама Шаңырақ', 'курама шанырак'],
        ['kk', 'Әлем Үні Һәм', 'алем уни хам'],
        ['kk', 'Łotwa', 'lotwa'],
    ])('writes in "%s" the letters of %s as on a plain keyboard: %s', (locale, text, plain) => {
        expect(normalizeSearchText(text, locale)).toBe(plain);
    });

    it('keeps apart the two letters that Ukrainian has a key for', () => {
        expect(normalizeSearchText('Індія', 'uk')).toBe('індія');
        expect(normalizeSearchText('Индия', 'uk')).toBe('индия');
    });

    it.each([
        "В'єтнам",
        'В’єтнам',
        'В‘єтнам',
        'Вʼєтнам',
        'В׳єтнам',
        'В`єтнам',
        'В´єтнам',
        'Вєтнам',
    ])('takes any apostrophe, or none: %s', (text) => {
        expect(normalizeSearchText(text, 'uk')).toBe('вєтнам');
    });

    it.each(['ארה״ב', 'ארה"ב', 'ארה”ב', 'ארה“ב', 'ארה„ב', 'ארהב'])(
        'takes any sign of a Hebrew abbreviation, or none: %s',
        (text) => {
            expect(normalizeSearchText(text, 'he')).toBe('ארהב');
        },
    );

    it('leaves out the dots of an abbreviation', () => {
        expect(normalizeSearchText('S.U.A.', 'ro')).toBe('sua');
        expect(normalizeSearchText('EE. UU.', 'es')).toBe('ee uu');
    });

    it('takes hyphens, dashes and brackets for spaces', () => {
        expect(normalizeSearchText('Caraș-Severin', 'ro')).toBe('caras severin');
        expect(normalizeSearchText('Congo – Kinshasa', 'ro')).toBe('congo kinshasa');
        expect(normalizeSearchText('  St. Martin (Franța) ', 'ro')).toBe('st martin franta');
    });

    /*
     * Every region Unicode knows, in every language of the site. A letter in the answer is one
     * that people have to leave out or cannot type, and PLAIN_LETTERS lacks it.
     */
    it('leaves no letter in the name of a country that a plain keyboard lacks', () => {
        const keys =
            /^[ a-z0-9а-я\p{Script=Georgian}\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Han}]$/u;
        const ownKeys: Record<string, string> = { sr: 'ђјљњћџ', uk: 'єі' };

        const left = SUPPORTED_LOCALES.flatMap((locale) =>
            regionNames(locale).flatMap((name) =>
                Array.from(normalizeSearchText(name, locale))
                    .filter((letter) => !keys.test(letter) && !ownKeys[locale]?.includes(letter))
                    .map((letter) => `${locale}: ${letter} in ${name}`),
            ),
        );

        expect(left).toEqual([]);
    });
});

describe('filterBySearch', () => {
    const counties = [
        { name: 'Cluj', code: 'CJ' },
        { name: 'Caraș-Severin', code: 'CS' },
        { name: 'Călărași', code: undefined },
    ];
    const search = (query: string) =>
        filterBySearch(counties, query, 'ro', ({ name, code }) => [name, code]).map(
            ({ name }) => name,
        );
    const finds = (text: string, query: string, locale: string) =>
        filterBySearch([text], query, locale, (item) => [item]).length === 1;

    it('finds an item by any of its texts, whichever side has the marks', () => {
        expect(search('calarasi')).toEqual(['Călărași']);
        expect(search('Călărași')).toEqual(['Călărași']);
        expect(search('cs')).toEqual(['Caraș-Severin']);
        expect(search('bihor')).toEqual([]);
    });

    it('keeps the order of the list', () => {
        expect(search('c')).toEqual(['Cluj', 'Caraș-Severin', 'Călărași']);
        expect(search('ara')).toEqual(['Caraș-Severin', 'Călărași']);
    });

    it('keeps everything while nothing is typed, in a list of its own', () => {
        for (const query of ['', '   ', '\t', '-']) {
            const all = filterBySearch(counties, query, 'ro', ({ name }) => [name]);
            expect(all).toEqual(counties);
            expect(all).not.toBe(counties);
        }
    });

    describe('with a letter that people type as two', () => {
        it.each([
            ['de', 'Österreich', 'oesterreich'],
            ['de', 'Österreich', 'Österreich'],
            ['de', 'Österreich', 'osterreich'],
            ['de', 'O\u0308sterreich', 'oesterreich'], // the same Ö as a letter and a mark
            ['de', 'Vereinigtes Königreich', 'VEREINIGTES KOENIGREICH'],
            ['de', 'Dänemark', 'daenemark'],
            ['de', 'Südkorea', 'suedkorea'],
            ['de', 'Färöer', 'faeroeer'],
            ['de', 'Färöer', 'faroer'], // an "oe" of its own
            ['no', 'Sør-Korea', 'soer korea'],
            ['da', 'Ålandsøerne', 'aalandsoeerne'],
            ['hr', 'Mađarska', 'madjarska'],
            ['sr', 'Мађарска', 'madjarska'],
        ])('finds in "%s" %s letter by letter by "%s"', (locale, text, query) => {
            for (let length = 1; length <= query.length; length++) {
                const typed = query.slice(0, length);
                expect(finds(text, typed, locale), typed).toBe(true);
            }
        });

        it('takes the two letters for one only where both are typed', () => {
            expect(finds('Österreich', 'est', 'de')).toBe(false);
            expect(finds('Mađarska', 'jar', 'hr')).toBe(false);
            expect(finds('Мађарска', 'jar', 'sr')).toBe(false);
        });

        it('still finds a text that has the two letters itself', () => {
            expect(finds('Israel', 'israel', 'de')).toBe(true);
            expect(finds('Azerbaidjan', 'azerbaidjan', 'sr')).toBe(true);
        });
    });

    describe('with a text in Serbian', () => {
        // The sentence has all thirty letters of the alphabet.
        it.each([
            'Љубазни фењерџија чађавог лица хоће да ми покаже штос.',
            'Ljubazni fenjerdžija čađavog lica hoće da mi pokaže štos.',
            'Ljubazni fenjerdzija cadjavog lica hoce da mi pokaze stos.',
            'Ljubazni fenjerdzija cadavog lica hoce da mi pokaze stos.',
        ])(
            'finds it in Cyrillic and in Latin letters, with their marks or without: %s',
            (typed) => {
                expect(
                    finds('Љубазни фењерџија чађавог лица хоће да ми покаже штос.', typed, 'sr'),
                ).toBe(true);
            },
        );

        it('finds every country Unicode knows by the Latin name Unicode has for it', () => {
            const latin = regionNames('sr-Latn');
            const missed = regionNames('sr').filter(
                (name, index) => !finds(name, latin[index], 'sr'),
            );

            expect(missed).toEqual([]);
        });

        it.each(['Đurđevdan', 'djurdjevdan', 'durdevdan'])(
            'finds it letter by letter, whichever way a đ is typed: %s',
            (name) => {
                for (let length = 1; length <= name.length; length++) {
                    const typed = name.slice(0, length);
                    expect(finds('Ђурђевдан', typed, 'sr'), typed).toBe(true);
                }
            },
        );

        it('looks for what is typed in Cyrillic only among Cyrillic texts', () => {
            expect(finds('Немачка', 'нем', 'sr')).toBe(true);
            expect(finds('Danemarca', 'нем', 'sr')).toBe(false);
        });

        it('keeps to the script of the text on the pages of other languages', () => {
            for (const locale of ['bg', 'ru', 'uk', 'kk']) {
                expect(finds('Мадагаскар', 'madagaskar', locale), locale).toBe(false);
            }
        });
    });
});
