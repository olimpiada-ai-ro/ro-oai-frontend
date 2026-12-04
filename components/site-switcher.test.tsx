import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ ongoing: false }));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ isAnyCompetitionOngoing: mocks.ongoing }),
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

import { SiteSwitcher } from '@/components/site-switcher';

function renderSwitcher() {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <SiteSwitcher />
        </NextIntlClientProvider>,
    );
}

describe('SiteSwitcher', () => {
    beforeEach(() => {
        mocks.ongoing = false;
    });

    it('links the three sites in the shared order and marks this one', () => {
        renderSwitcher();

        const nav = screen.getByRole('navigation', {
            name: 'Site-urile Olimpiadei de Inteligență Artificială',
        });
        const links = within(nav).getAllByRole('link');
        expect(links.map((link) => link.textContent)).toEqual(['Site ONIA', 'Exersează', 'Învață']);
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            'https://olimpiada-ai.ro/',
            '/',
            'https://ai-academia.ro/',
        ]);
        expect(links[1]).toHaveAttribute('aria-current', 'page');
        expect(links[0]).not.toHaveAttribute('aria-current');
        // Same tab, and the visible label stays the accessible name.
        for (const link of links) {
            expect(link).not.toHaveAttribute('target');
            expect(link).not.toHaveAttribute('aria-label');
        }
        expect(links[2]).toHaveAttribute('title', 'Învață la Academia AI');
    });

    it('stays out of the way for a participant of a round in competition mode', () => {
        mocks.ongoing = true;
        const { container } = renderSwitcher();
        expect(container).toBeEmptyDOMElement();
    });
});
