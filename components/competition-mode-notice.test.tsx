import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ restricted: true, authenticated: true }));
vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({
        isAnyCompetitionOngoing: mocks.restricted,
        authenticated: mocks.authenticated,
    }),
}));
import { CompetitionModeNotice } from '@/components/competition-mode-notice';

function renderNotice(locale: 'ro' | 'en' = 'ro') {
    return render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'ro' ? roMessages : enMessages}
        >
            <CompetitionModeNotice />
        </NextIntlClientProvider>,
    );
}

describe('CompetitionModeNotice', () => {
    beforeEach(() => {
        mocks.restricted = true;
        mocks.authenticated = true;
    });

    it.each([true, false])(
        'explains global restrictions when authenticated=%s',
        (authenticated) => {
            mocks.authenticated = authenticated;
            renderNotice();
            const notice = screen.getByRole('complementary', {
                name: 'Platforma este în mod competiție',
            });
            expect(notice).toHaveTextContent(
                'Antrenamentul este închis pentru toată lumea, autentificat sau nu, până la dezactivarea modului.',
            );
            expect(notice).toHaveTextContent('Pagina de competiții rămâne deschisă.');
            expect(notice).not.toHaveTextContent('participi');
            expect(notice).not.toHaveTextContent('Runda ta');
        },
    );

    it('names the closed practice areas', () => {
        renderNotice();
        expect(screen.getByText('Închise cât timp modul este activ')).toBeInTheDocument();
        expect(
            within(screen.getByRole('list'))
                .getAllByRole('listitem')
                .map((item) => item.textContent),
        ).toEqual(['Probleme', 'Drumul ONIA', 'Teorie', 'Editoriale', 'Articole']);
    });

    it('shows nothing when competition mode is off', () => {
        mocks.restricted = false;
        expect(renderNotice().container).toBeEmptyDOMElement();
    });

    it('is translated', () => {
        renderNotice('en');
        expect(
            screen.getByRole('complementary', { name: 'The platform is in competition mode' }),
        ).toHaveTextContent(
            'Practice is closed to everyone, signed in or not, until the mode is disabled.',
        );
    });

    it('keeps its text in the locale files', () => {
        expect(readFileSync('components/competition-mode-notice.tsx', 'utf8')).not.toMatch(
            /[ăâîșțĂÂÎȘȚ]/,
        );
    });
});
