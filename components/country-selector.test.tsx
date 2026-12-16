import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CountrySelector } from '@/components/country-selector';
import type { Country } from '@/lib/types';

// As the API sends them and in its order, with its own names: English, and Romanian.
const countries: Country[] = [
    { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
    { code: 'US', name: 'United States', nameRo: 'Statele Unite', flagEmoji: '🇺🇸' },
    { code: 'GB', name: 'United Kingdom', nameRo: 'Regatul Unit', flagEmoji: '🇬🇧' },
    { code: 'DE', name: 'Germany', nameRo: 'Germania', flagEmoji: '🇩🇪' },
    { code: 'FR', name: 'France', nameRo: 'Franța', flagEmoji: '🇫🇷' },
    { code: 'KZ', name: 'Kazakhstan', nameRo: 'Kazahstan', flagEmoji: '🇰🇿' },
    { code: 'UA', name: 'Ukraine', nameRo: 'Ucraina', flagEmoji: '🇺🇦' },
    { code: 'CZ', name: 'Czech Republic', nameRo: 'Cehia', flagEmoji: '🇨🇿' },
    { code: 'HU', name: 'Hungary', nameRo: 'Ungaria', flagEmoji: '🇭🇺' },
    { code: 'NL', name: 'Netherlands', nameRo: 'Olanda', flagEmoji: '🇳🇱' },
    { code: 'AT', name: 'Austria', nameRo: 'Austria', flagEmoji: '🇦🇹' },
    { code: 'LV', name: 'Latvia', nameRo: 'Letonia', flagEmoji: '🇱🇻' },
    { code: 'KR', name: 'South Korea', nameRo: 'Coreea de Sud', flagEmoji: '🇰🇷' },
    { code: 'VN', name: 'Vietnam', nameRo: 'Vietnam', flagEmoji: '🇻🇳' },
    { code: 'TR', name: 'Turkey', nameRo: 'Turcia', flagEmoji: '🇹🇷' },
];

const onChange = vi.fn();

async function search(locale: string, typed: string) {
    const user = userEvent.setup();
    render(
        <NextIntlClientProvider locale={locale} messages={{}}>
            <CountrySelector
                value={null}
                onChange={onChange}
                countries={countries}
                placeholder="Country"
                searchPlaceholder="Search"
                emptyText="Nothing found"
                locale={locale}
            />
        </NextIntlClientProvider>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Country' }));
    await user.type(screen.getByPlaceholderText('Search'), typed);
    return user;
}

/** The countries on the screen, each with its flag, from top to bottom. */
function found() {
    return screen.queryAllByRole('option').map((option) => option.textContent);
}

describe('the search of the country selector', () => {
    beforeEach(() => onChange.mockReset());

    it.each([
        ['ro', 'romania', '🇷🇴România'],
        ['ro', 'ROMANIA ', '🇷🇴România'],
        ['ro', 'românia', '🇷🇴România'],
        ['ro', 'franta', '🇫🇷Franța'],
        ['ro', 'Franţa', '🇫🇷Franța'], // the letter with a cedilla, from older keyboards
        ['ro', 'tarile de jos', '🇳🇱Țările de Jos'],
        ['de', 'rumanien', '🇷🇴Rumänien'],
        ['de', 'Österreich', '🇦🇹Österreich'],
        ['de', 'oesterreich', '🇦🇹Österreich'],
        ['fr', 'coree du sud', '🇰🇷Corée du Sud'],
        ['fr', 'etats unis', '🇺🇸États-Unis'],
        ['cs', 'madarsko', '🇭🇺Maďarsko'],
        ['pl', 'lotwa', '🇱🇻Łotwa'],
        ['pl', 'Łotwa', '🇱🇻Łotwa'],
        ['hr', 'madarska', '🇭🇺Mađarska'],
        ['hr', 'madjarska', '🇭🇺Mađarska'],
        ['sr', 'мађарска', '🇭🇺Мађарска'],
        ['sr', 'Mađarska', '🇭🇺Мађарска'],
        ['sr', 'madjarska', '🇭🇺Мађарска'],
        ['da', 'ostrig', '🇦🇹Østrig'],
        ['da', 'rumaenien', '🇷🇴Rumænien'],
        ['uk', "в'єтнам", '🇻🇳Вʼєтнам'],
        ['he', "צ'כיה", '🇨🇿צ׳כיה'],
        ['ar', 'المانيا', '🇩🇪ألمانيا'],
        ['ar', 'المملكه المتحده', '🇬🇧المملكة المتحدة'],
        ['kk', 'казакстан', '🇰🇿Қазақстан'],
    ])('on a page in "%s" finds by "%s" only %s', async (locale, typed, country) => {
        await search(locale, typed);
        expect(found()).toEqual([country]);
    });

    it.each([
        ['ro', 'germany', '🇩🇪Germania'],
        ['ro', 'olanda', '🇳🇱Țările de Jos'],
        ['en', 'turkey', '🇹🇷Türkiye'],
        ['en', 'czech republic', '🇨🇿Czechia'],
        ['ka', 'romania', '🇷🇴რუმინეთი'],
    ])(
        'on a page in "%s" finds by "%s", a name of the API, only %s',
        async (locale, typed, country) => {
            await search(locale, typed);
            expect(found()).toEqual([country]);
        },
    );

    it.each([
        ['ro', 'SUA', '🇺🇸Statele Unite ale Americii'],
        ['ro', 'marea britanie', '🇬🇧Regatul Unit'],
        ['ro', 'anglia', '🇬🇧Regatul Unit'],
        ['en', 'holland', '🇳🇱Netherlands'],
        ['de', 'england', '🇬🇧Vereinigtes Königreich'],
        ['cs', 'holandsko', '🇳🇱Nizozemsko'],
        ['sr', 'SAD', '🇺🇸Сједињене Државе'],
        ['he', 'ארה"ב', '🇺🇸ארצות הברית'],
    ])(
        'on a page in "%s" finds by "%s", an everyday name, only %s',
        async (locale, typed, country) => {
            await search(locale, typed);
            expect(found()).toEqual([country]);
        },
    );

    it('finds a country by its code', async () => {
        await search('ro', 'kz');
        expect(found()).toEqual(['🇰🇿Kazahstan']);
    });

    it('keeps the order of the list, whichever name matched', async () => {
        await search('ro', 'an');
        expect(found()).toEqual([
            '🇷🇴România',
            '🇬🇧Regatul Unit', // Anglia
            '🇩🇪Germania',
            '🇫🇷Franța',
            '🇰🇿Kazahstan',
            '🇳🇱Țările de Jos', // Olanda
        ]);
    });

    it('shows the United Kingdom first for "uk", although Ukraine begins so', async () => {
        await search('ro', 'uk');
        expect(found()).toEqual(['🇬🇧Regatul Unit', '🇺🇦Ucraina']);
    });

    it('shows every country again once the search is emptied', async () => {
        const user = await search('ro', 'romania');
        await user.clear(screen.getByPlaceholderText('Search'));
        expect(found()).toHaveLength(countries.length);
        await user.type(screen.getByPlaceholderText('Search'), '   ');
        expect(found()).toHaveLength(countries.length);
    });

    it('says so when no country has what was typed', async () => {
        await search('ro', 'atlantis');
        expect(found()).toEqual([]);
        expect(screen.getByText('Nothing found')).toBeVisible();
    });

    it('chooses the country found', async () => {
        const user = await search('ro', 'romania');
        await user.keyboard('{Enter}');
        expect(onChange).toHaveBeenCalledExactlyOnceWith('RO');
    });
});
