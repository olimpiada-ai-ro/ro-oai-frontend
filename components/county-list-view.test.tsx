import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/ro.json';

const getCountiesMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api', () => ({ getCounties: getCountiesMock, getCountryCounties: vi.fn() }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { CountyListView } from '@/components/county-list-view';

/** The counties on the screen, from top to bottom. */
function found() {
    return screen.queryAllByRole('link').map((link) => link.textContent);
}

describe('CountyListView', () => {
    beforeEach(() => {
        getCountiesMock.mockReset().mockResolvedValue([
            { id: 1, name: 'Timiș', code: 'TM' },
            { id: 2, name: 'Caraș-Severin', code: 'CS' },
            { id: 3, name: 'Călărași', code: 'CL' },
            { id: 4, name: 'Bistrița-Năsăud', code: 'BN' },
        ]);
    });

    it('renders direct county links from the public directory without a second fetch', () => {
        render(
            <NextIntlClientProvider locale="ro" messages={messages}>
                <CountyListView
                    countryCode="RO"
                    initialCounties={[
                        {
                            id: 14,
                            code: 'CJ',
                            name: 'Cluj',
                            statistics: { totalUsers: 9, totalInstitutions: 3 },
                        },
                    ]}
                />
            </NextIntlClientProvider>,
        );
        expect(screen.getByRole('link', { name: /Cluj/ })).toHaveAttribute(
            'href',
            '/countries/RO/counties/14',
        );
        expect(getCountiesMock).not.toHaveBeenCalled();
    });

    it('finds a county typed in plain letters, and sorts what it found', async () => {
        const user = userEvent.setup();
        render(
            <NextIntlClientProvider locale="ro" messages={messages}>
                <CountyListView />
            </NextIntlClientProvider>,
        );
        const all = ['Bistrița-NăsăudBN', 'Caraș-SeverinCS', 'CălărașiCL', 'TimișTM'];
        await screen.findByRole('link', { name: /Timiș/ });
        expect(found()).toEqual(all);

        const search = screen.getByRole('searchbox');
        await user.type(search, 'ara');
        expect(found()).toEqual(['Caraș-SeverinCS', 'CălărașiCL']);

        await user.clear(search);
        await user.type(search, 'bistrita nasaud');
        expect(found()).toEqual(['Bistrița-NăsăudBN']);

        await user.clear(search);
        await user.type(search, 'tm');
        expect(found()).toEqual(['TimișTM']);

        await user.clear(search);
        expect(found()).toEqual(all);
    });
});
