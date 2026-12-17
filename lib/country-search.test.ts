import { describe, expect, it } from 'vitest';

import { EVERYDAY_NAMES, getCountrySearchTexts } from './country-search';
import { filterBySearch } from './search-text';
import { type Country, type Locale, SUPPORTED_LOCALES } from './types';

// The countries of the API, in its order.
const codes =
    'RO MD US GB DE FR IT ES CA AU KZ GE UZ AZ AM KG TJ TM UA BY PL CZ SK HU BG RS HR CY NL BE CH ' +
    'AT SE NO DK FI IS IE LI LU EE LV LT MT PT SI GR CN JP KR IN SG TH VN ID MY PH TR IL AE SA BR ' +
    'AR CL MX ZA EG NG KE NZ RU DZ BD';
// Its names, English and Romanian, where they are not the ones of Unicode.
const ownNames: Record<string, [name: string, nameRo: string]> = {
    MD: ['Moldova', 'Moldova'],
    US: ['United States', 'Statele Unite'],
    CZ: ['Czech Republic', 'Cehia'],
    NL: ['Netherlands', 'Olanda'],
    MY: ['Malaysia', 'Malaezia'],
    TR: ['Turkey', 'Turcia'],
};
const english = new Intl.DisplayNames(['en'], { type: 'region' });
const romanian = new Intl.DisplayNames(['ro'], { type: 'region' });
const countries = codes.split(' ').map((code): Country => {
    const [name, nameRo] = ownNames[code] ?? [english.of(code) ?? code, romanian.of(code)];
    return { code, name, nameRo, flagEmoji: '' };
});

function search(locale: string, typed: string) {
    return filterBySearch(countries, typed, locale, (country) =>
        getCountrySearchTexts(country, locale),
    ).map(({ code }) => code);
}

describe('getCountrySearchTexts', () => {
    // Typed as people type: small letters, no marks.
    it.each<[Locale, us: string, gb: string]>([
        ['ro', 'sua', 'anglia'],
        ['en', 'usa', 'england'],
        ['de', 'amerika', 'grossbritannien'],
        ['bg', 'сащ', 'англия'],
        ['sr', 'сад', 'енглеска'],
        ['uk', 'сша', 'англія'],
        ['hu', 'amerika', 'anglia'],
        ['ru', 'сша', 'англия'],
        ['kk', 'акш', 'англия'],
        ['ka', 'აშშ', 'ინგლისი'],
        ['fr', 'amerique', 'angleterre'],
        ['nl', 'amerika', 'engeland'],
        ['et', 'ameerika', 'inglismaa'],
        ['fi', 'amerikka', 'englanti'],
        ['sv', 'amerika', 'england'],
        ['lv', 'asv', 'anglija'],
        ['lt', 'jav', 'anglija'],
        ['hr', 'sad', 'engleska'],
        ['sk', 'amerika', 'anglicko'],
        ['sl', 'zda', 'anglija'],
        ['cs', 'amerika', 'anglie'],
        ['da', 'amerika', 'england'],
        ['it', 'america', 'inghilterra'],
        ['es', 'eeuu', 'inglaterra'],
        ['pt', 'eua', 'inglaterra'],
        ['pl', 'ameryka', 'anglia'],
        ['no', 'amerika', 'england'],
        ['zh-CN', 'usa', '英格兰'],
        ['ar', 'امريكا', 'انجلترا'],
        ['he', 'אמריקה', 'אנגליה'],
    ])('on a page in "%s" finds the United States by "%s" and the UK by "%s"', (locale, us, gb) => {
        expect(search(locale, us)).toEqual(['US']);
        expect(search(locale, gb)).toEqual(['GB']);
    });

    it.each<[Locale, typed: string, code: string]>([
        ['ro', 'america', 'US'],
        ['ro', 'marea britanie', 'GB'],
        ['ro', 'bielorusia', 'BY'],
        ['ro', 'kirgizstan', 'KG'],
        ['en', 'united states of america', 'US'],
        ['en', 'great britain', 'GB'],
        ['en', 'holland', 'NL'],
        ['en', 'uae', 'AE'],
        ['de', 'oesterreich', 'AT'],
        ['de', 'tuerkei', 'TR'],
        ['de', 'est', 'EE'], // and not "Oesterreich"
        ['de', 'vae', 'AE'],
        ['da', 'oestrig', 'AT'],
        ['no', 'soer-korea', 'KR'],
        ['hr', 'madjarska', 'HU'],
        ['nl', 'slovakije', 'SK'],
        ['no', 'noreg', 'NO'],
        ['it', 'malesia', 'MY'],
        ['sr', 'нем', 'DE'], // and not Denmark, "Danemarca" in Romanian
        ['sr', 'Nemačka', 'DE'],
        ['sr', 'nemacka', 'DE'],
        ['sr', 'srbija', 'RS'],
        ['sr', 'SAD', 'US'],
        ['sr', 'engleska', 'GB'],
        ['sr', 'JAR', 'ZA'], // and not Hungary, "Madjarska" without the key for đ
        ['sr', 'dan', 'DK'], // and not "Azerbaidjan"
        ['ru', 'юар', 'ZA'],
        ['ru', 'южная корея', 'KR'],
        ['kk', 'австрия', 'AT'],
        ['ka', 'სამხრეთი კორეა', 'KR'],
        ['fi', 'hollanti', 'NL'],
        ['cs', 'holandsko', 'NL'],
        ['es', 'republica checa', 'CZ'],
        ['pt', 'cingapura', 'SG'],
        ['lt', 'sakartvelas', 'GE'],
        ['sl', 'savdska arabija', 'SA'],
        ['zh-CN', '阿联酋', 'AE'],
        ['ar', 'المجر', 'HU'],
        ['he', 'דרום קוריאה', 'KR'],
        ['he', 'סעודיה', 'SA'],
    ])('on a page in "%s" finds by "%s" only %s', (locale, typed, code) => {
        expect(search(locale, typed)).toEqual([code]);
    });

    it.each([
        'sua',
        'SUA',
        'S.U.A.',
        's.u.a',
        'U.S.A.',
        'ee.uu.',
        'EE. UU.',
        'ארה"ב',
        'ארה״ב',
        'ארהב',
    ])('finds the United States by the initials, with their signs or without: %s', (typed) => {
        const locale = /\p{Script=Hebrew}/u.test(typed) ? 'he' : 'es';
        expect(search(locale, typed)).toEqual(['US']);
    });

    it('finds in every language the names with a letter typed as two', () => {
        const asTwo: Record<string, string> = {
            ä: 'ae',
            å: 'aa',
            đ: 'dj',
            ö: 'oe',
            ø: 'oe',
            ü: 'ue',
        };
        let tried = 0;

        for (const locale of SUPPORTED_LOCALES) {
            const names = new Intl.DisplayNames([locale], { type: 'region' });
            for (const { code } of countries) {
                const name = (names.of(code) ?? code).toLocaleLowerCase(locale);
                const typed = name.replace(/[äåđöøü]/g, (letter) => asTwo[letter]);
                if (typed === name) continue;
                expect(search(locale, typed), `${locale}: ${typed}`).toEqual(search(locale, name));
                tried++;
            }
        }

        expect(tried).toBeGreaterThan(30);
    });

    it('finds every country by its Serbian name in Latin letters, with marks or without', () => {
        const latin = new Intl.DisplayNames(['sr-Latn'], { type: 'region' });
        const cyrillic = new Intl.DisplayNames(['sr'], { type: 'region' });

        for (const { code } of countries) {
            const name = latin.of(code) ?? code;
            const plain = name.normalize('NFD').replace(/\p{Mark}/gu, '');
            const asInCyrillic = search('sr', cyrillic.of(code) ?? code);

            expect(asInCyrillic).toContain(code);
            // "Madarska" and "Madjarska": NFD does not take đ apart
            for (const typed of [name, plain.replace('đ', 'd'), plain.replace('đ', 'dj')]) {
                expect(search('sr', typed), typed).toEqual(asInCyrillic);
            }
        }
    });

    it('knows the English and Romanian names on every page', () => {
        expect(search('de', 'england')).toEqual(['GB']);
        expect(search('en', 'anglia')).toEqual(['GB']);
        expect(search('hu', 'sua')).toEqual(['US']);
        // as the English pages show them; the API says "Czech Republic" and "Turkey"
        expect(search('ro', 'czechia')).toEqual(['CZ']);
        expect(search('ro', 'turkiye')).toEqual(['TR']);
    });

    it('lists the United Kingdom before Ukraine for "uk", in the order of the list', () => {
        expect(search('en', 'uk')).toEqual(['GB', 'UA']);
        expect(search('ro', 'uk')).toEqual(['GB', 'UA']);
    });
});

describe('EVERYDAY_NAMES', () => {
    it('leads from every name to its own country, and from two to another one as well', () => {
        const others = Object.entries(EVERYDAY_NAMES).flatMap(([locale, names]) =>
            Object.entries(names).flatMap(([code, everyday]) =>
                everyday.flatMap((name) => {
                    const found = search(locale, name).filter((other) => other !== code);
                    return countries.some((country) => country.code === code)
                        ? found.map((other) => `${locale}: ${name} (${code}) finds ${other} too`)
                        : [`${locale}: ${code} is no country of the API`];
                }),
            ),
        );

        // "Ukraine" begins with "uk", and "New Zealand" has "zea" in it.
        expect(others).toEqual(['en: UK (GB) finds UA too', 'pl: ZEA (AE) finds NZ too']);
    });
});
