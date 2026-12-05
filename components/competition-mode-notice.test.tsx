import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({
    restricted: true,
    authenticated: true,
    scope: 'PARTICIPANTS' as 'PARTICIPANTS' | 'EVERYONE' | null,
}));

vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({
        isAnyCompetitionOngoing: mocks.restricted,
        competitionModeScope: mocks.scope,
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

describe('CompetitionModeNotice (Q-07)', () => {
    beforeEach(() => {
        mocks.restricted = true;
        mocks.authenticated = true;
        mocks.scope = 'PARTICIPANTS';
    });

    it('tells a participant why practice is closed for them and that it returns', () => {
        renderNotice();

        const notice = screen.getByRole('complementary', {
            name: 'Ești într-o rundă în mod competiție',
        });
        expect(notice).toHaveTextContent(
            'Până la sfârșitul rundei, exersarea este închisă pentru tine, pentru că participi la o rundă care se desfășoară în mod competiție.',
        );
        expect(notice).toHaveTextContent('După ce runda se încheie, totul redevine disponibil.');
        expect(notice).toHaveTextContent('Runda ta și pagina de competiții rămân deschise.');
    });

    it('names what is closed: problems, the ONIA Path, theory, editorials and articles', () => {
        renderNotice();

        expect(screen.getByText('Închise pentru tine până atunci')).toBeInTheDocument();
        const closed = within(screen.getByRole('list')).getAllByRole('listitem');
        expect(closed.map((item) => item.textContent)).toEqual([
            'Probleme',
            'Drumul ONIA',
            'Teorie',
            'Editoriale',
            'Articole',
        ]);
    });

    it('never says that practice is closed for everybody', () => {
        const { container } = renderNotice();

        const text = container.textContent ?? '';
        expect(text).toContain('pentru tine');
        // The wording from before the mode became per participant.
        expect(text).not.toContain('Pe durata competiției');
        expect(text).not.toContain('restricționat');
    });

    it('shows nothing to somebody the mode does not restrict', () => {
        mocks.restricted = false;
        const { container } = renderNotice();
        expect(container).toBeEmptyDOMElement();
    });

    it('does not tell a visitor that they take part in a round', () => {
        // Only when an administrator applies the mode to everybody, as at on-site stages,
        // is somebody without an account restricted.
        mocks.authenticated = false;
        renderNotice();

        const notice = screen.getByRole('complementary', {
            name: 'Platforma este în mod competiție',
        });
        expect(notice).toHaveTextContent(
            'Se desfășoară o rundă în mod competiție, iar până la sfârșitul ei exersarea este închisă.',
        );
        expect(notice).toHaveTextContent('După ce runda se încheie, totul redevine disponibil.');
        expect(notice).toHaveTextContent('Pagina de competiții rămâne deschisă.');
        expect(notice).not.toHaveTextContent('participi');
        expect(notice).not.toHaveTextContent('Runda ta');
        expect(
            within(notice)
                .getAllByRole('listitem')
                .map((item) => item.textContent),
        ).toEqual(['Probleme', 'Drumul ONIA', 'Teorie', 'Editoriale', 'Articole']);
    });

    it('does not tell a signed-in student that they take part when practice is closed for everybody', () => {
        // The scope "everyone", for on-site stages: the student may be in no round at all.
        mocks.scope = 'EVERYONE';
        renderNotice();

        const notice = screen.getByRole('complementary', {
            name: 'Platforma este în mod competiție',
        });
        expect(notice).toHaveTextContent('exersarea este închisă');
        expect(notice).not.toHaveTextContent('participi');
        expect(notice).not.toHaveTextContent('pentru tine');
    });

    it('keeps the participant wording when an older backend does not name the scope', () => {
        mocks.scope = null;
        renderNotice();

        expect(
            screen.getByRole('complementary', { name: 'Ești într-o rundă în mod competiție' }),
        ).toBeInTheDocument();
    });

    it('is translated', () => {
        renderNotice('en');

        const notice = screen.getByRole('complementary', {
            name: 'You are in a round in competition mode',
        });
        expect(notice).toHaveTextContent(
            'Until the round ends, practice is closed for you, because you are taking part in a round that runs in competition mode.',
        );
        expect(notice).toHaveTextContent('Once the round ends, everything is available again.');
    });

    it('keeps its texts in the locale files', () => {
        const source = readFileSync('components/competition-mode-notice.tsx', 'utf8');
        expect(source).not.toMatch(/[ăâîșțĂÂÎȘȚ]/);
        expect(source).not.toMatch(/competiți|restricționat|Probleme|Roadmap/);
    });
});
