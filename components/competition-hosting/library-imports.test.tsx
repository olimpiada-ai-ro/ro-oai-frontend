import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type {
    CompetitionHostingPage,
    LibraryImport,
    LibraryProblem,
} from '@/lib/competition-hosting';

const mocks = vi.hoisted(() => ({
    search: vi.fn(),
    listImports: vi.fn(),
    importProblem: vi.fn(),
    removeImport: vi.fn(),
    refresh: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    searchLibraryProblems: mocks.search,
    getLibraryImports: mocks.listImports,
    importLibraryProblem: mocks.importProblem,
    removeLibraryImport: mocks.removeImport,
}));

import { LibraryImports } from '@/components/competition-hosting/library-imports';
import { CompetitionHostingApiError } from '@/lib/competition-hosting';

const COMPETITION = 42;

function libraryProblem(overrides: Partial<LibraryProblem> = {}): LibraryProblem {
    return {
        id: 3,
        title: 'Prețul apartamentelor',
        difficulty: 'EASY',
        skillTags: ['REGRESSION', 'TABULAR', 'METRIC_MAE'],
        evaluationType: 'CSV',
        imported: false,
        ...overrides,
    };
}

function imported(overrides: Partial<LibraryImport> = {}): LibraryImport {
    return {
        problemId: 901,
        sourceProblemId: 7,
        title: 'Cifre scrise de mână',
        // 12:30 in Romania.
        importedAt: '2026-12-04T10:30:00Z',
        ...overrides,
    };
}

function found(
    content: LibraryProblem[],
    page: Partial<CompetitionHostingPage<LibraryProblem>['page']> = {},
): CompetitionHostingPage<LibraryProblem> {
    return {
        content,
        page: { number: 0, size: 20, totalElements: content.length, totalPages: 1, ...page },
    };
}

function refusal(status: number, code?: string) {
    return new CompetitionHostingApiError(status, 'Refused by the server', code);
}

function renderLibrary(
    props: { canImport?: boolean; initialImports?: LibraryImport[] | null } = {},
) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages} timeZone="Europe/Bucharest">
            <LibraryImports
                competitionId={COMPETITION}
                canImport={props.canImport ?? true}
                initialImports={props.initialImports === undefined ? [] : props.initialImports}
            />
        </NextIntlClientProvider>,
    );
}

const importedSection = () => screen.getByRole('region', { name: 'Importate în această rundă' });
const searchSection = () => screen.getByRole('region', { name: 'Caută în bibliotecă' });

describe('LibraryImports (R-10)', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
        mocks.search.mockResolvedValue(found([libraryProblem()]));
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('lists what the round has imported, with the count against the limit', async () => {
        renderLibrary({ initialImports: [imported()] });

        const section = importedSection();
        expect(within(section).getByText('1 din 20')).toBeInTheDocument();
        expect(within(section).getByText('Cifre scrise de mână')).toBeInTheDocument();
        expect(within(section).getByText(/Importată la 4 dec\b.*2026.*12:30/)).toBeInTheDocument();
        expect(
            within(section).getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
        ).toHaveTextContent('Scoate');
        await screen.findByText('O problemă găsită');
    });

    it('says when nothing was imported yet', async () => {
        renderLibrary();

        expect(
            within(importedSection()).getByText(
                'Nu ai importat încă nicio problemă din bibliotecă.',
            ),
        ).toBeInTheDocument();
        await screen.findByText('O problemă găsită');
    });

    it('shows the importable public problems as soon as the section opens', async () => {
        mocks.search.mockResolvedValue(
            found([libraryProblem(), libraryProblem({ id: 4, title: 'Recenzii de filme' })], {
                totalElements: 21,
                totalPages: 2,
            }),
        );
        renderLibrary();

        expect(screen.getByRole('status')).toHaveTextContent('Se caută în bibliotecă…');
        expect(await screen.findByText('21 de probleme găsite')).toBeInTheDocument();
        expect(mocks.search).toHaveBeenCalledWith(COMPETITION, { search: '', page: 0 });

        const row = screen.getByRole('link', { name: /Prețul apartamentelor/ }).closest('li');
        expect(row).not.toBeNull();
        expect(within(row as HTMLElement).getByText('Ușoară · CSV')).toBeInTheDocument();
        // What the problem teaches; the metric is left out.
        expect(within(row as HTMLElement).getByText('Regresie')).toBeInTheDocument();
        expect(within(row as HTMLElement).getByText('Date tabelare')).toBeInTheDocument();
        expect(within(row as HTMLElement).queryByText(/MAE/)).not.toBeInTheDocument();
        // The organizer can read the problem before importing it, without losing the search.
        const link = screen.getByRole('link', { name: /Prețul apartamentelor/ });
        expect(link).toHaveAttribute('href', '/problems/3');
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAccessibleName('Prețul apartamentelor (se deschide într-o filă nouă)');
    });

    it('searches by the words the organizer types', async () => {
        renderLibrary();
        await screen.findByText('O problemă găsită');
        mocks.search.mockResolvedValue(found([]));

        await userEvent.type(
            screen.getByRole('searchbox', { name: 'Titlul problemei' }),
            ' cifre ',
        );
        await userEvent.click(screen.getByRole('button', { name: 'Caută' }));

        await waitFor(() =>
            expect(mocks.search).toHaveBeenLastCalledWith(COMPETITION, {
                search: 'cifre',
                page: 0,
            }),
        );
        expect(await screen.findByText('Nicio problemă găsită')).toBeInTheDocument();
        expect(
            screen.getByText('Nicio problemă publică nu se potrivește căutării.'),
        ).toBeInTheDocument();
    });

    it('pages through the results', async () => {
        mocks.search.mockResolvedValue(
            found([libraryProblem()], { totalElements: 21, totalPages: 2 }),
        );
        renderLibrary();
        await screen.findByText('21 de probleme găsite');

        const pages = screen.getByRole('navigation', {
            name: 'Paginile secțiunii Caută în bibliotecă',
        });
        expect(within(pages).getByText('Pagina 1 din 2')).toBeInTheDocument();
        const previous = within(pages).getByRole('button', { name: 'Anterior' });
        const next = within(pages).getByRole('button', { name: 'Înainte' });
        expect(previous).toHaveAttribute('aria-disabled', 'true');

        mocks.search.mockResolvedValue(
            found([libraryProblem({ id: 30, title: 'Sunete de păsări' })], {
                number: 1,
                totalElements: 21,
                totalPages: 2,
            }),
        );
        await userEvent.click(next);

        expect(await screen.findByRole('link', { name: /Sunete de păsări/ })).toBeInTheDocument();
        expect(mocks.search).toHaveBeenLastCalledWith(COMPETITION, { search: '', page: 1 });
        expect(within(pages).getByText('Pagina 2 din 2')).toBeInTheDocument();
        // On the last page the button stays where the keyboard is, but does nothing.
        expect(next).toHaveAttribute('aria-disabled', 'true');
        expect(next).toHaveFocus();
        const calls = mocks.search.mock.calls.length;
        await userEvent.click(next);
        expect(mocks.search).toHaveBeenCalledTimes(calls);
    });

    it('imports a problem and shows it among the imported ones', async () => {
        mocks.importProblem.mockResolvedValue(
            imported({ problemId: 902, sourceProblemId: 3, title: 'Prețul apartamentelor' }),
        );
        renderLibrary({ initialImports: [imported()] });

        const importButton = await screen.findByRole('button', {
            name: 'Importă problema Prețul apartamentelor',
        });
        expect(importButton).toHaveTextContent('Importă');
        await userEvent.click(importButton);

        expect(mocks.importProblem).toHaveBeenCalledWith(COMPETITION, 3);
        const section = importedSection();
        expect(await within(section).findByText('Prețul apartamentelor')).toBeInTheDocument();
        expect(within(section).getByText('2 din 20')).toBeInTheDocument();
        // The row says it is imported, and the keyboard stays on the same button.
        const done = within(searchSection()).getByRole('button', {
            name: 'Importată: Prețul apartamentelor',
        });
        expect(done).toHaveAttribute('aria-disabled', 'true');
        expect(done).toHaveFocus();
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Problema a fost importată în rundă');
        expect(mocks.refresh).toHaveBeenCalled();

        // A second press imports nothing.
        await userEvent.click(done);
        expect(mocks.importProblem).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            'LIBRARY_IMPORT_NOT_ALLOWED',
            409,
            'Importul nu mai este posibil: runda trebuie să fie privată, aprobată și să nu fi început.',
        ],
        ['LIBRARY_IMPORT_DUPLICATE', 409, 'Problema este deja importată în această rundă.'],
        [
            'LIBRARY_IMPORT_LIMIT',
            409,
            'Ai atins limita de 20 de probleme importate pentru o rundă.',
        ],
        [undefined, 404, 'Problema nu mai este disponibilă în bibliotecă.'],
        [undefined, 500, 'Problema nu a putut fi importată. Încearcă din nou.'],
    ])(
        'explains a refused import (%s, HTTP %i) next to the problem',
        async (code, status, text) => {
            mocks.importProblem.mockRejectedValue(refusal(status, code));
            mocks.listImports.mockResolvedValue([]);
            renderLibrary();

            const importButton = await screen.findByRole('button', {
                name: 'Importă problema Prețul apartamentelor',
            });
            await userEvent.click(importButton);

            const row = screen.getByRole('link', { name: /Prețul apartamentelor/ }).closest('li');
            const alert = await within(row as HTMLElement).findByRole('alert');
            expect(alert).toHaveTextContent(text);
            // The server's own English message is not what the organizer reads.
            expect(alert).not.toHaveTextContent('Refused by the server');
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
        },
    );

    it('reads the round again when it stopped allowing imports', async () => {
        mocks.importProblem.mockRejectedValue(refusal(409, 'LIBRARY_IMPORT_NOT_ALLOWED'));
        renderLibrary();

        await userEvent.click(
            await screen.findByRole('button', { name: 'Importă problema Prețul apartamentelor' }),
        );

        await screen.findByRole('alert');
        expect(mocks.refresh).toHaveBeenCalled();
    });

    it('catches up when the problem was imported from somewhere else', async () => {
        mocks.importProblem.mockRejectedValue(refusal(409, 'LIBRARY_IMPORT_DUPLICATE'));
        mocks.listImports.mockResolvedValue([
            imported({ problemId: 902, sourceProblemId: 3, title: 'Prețul apartamentelor' }),
        ]);
        renderLibrary();

        await userEvent.click(
            await screen.findByRole('button', { name: 'Importă problema Prețul apartamentelor' }),
        );

        expect(
            await within(importedSection()).findByText('Prețul apartamentelor'),
        ).toBeInTheDocument();
        expect(mocks.listImports).toHaveBeenCalledWith(COMPETITION);
        expect(
            within(searchSection()).getByRole('button', {
                name: 'Importată: Prețul apartamentelor',
            }),
        ).toBeInTheDocument();
    });

    it('stops offering imports at the limit of 20 for a round', async () => {
        const twenty = Array.from({ length: 20 }, (_, index) =>
            imported({ problemId: 900 + index, sourceProblemId: 100 + index, title: `P${index}` }),
        );
        renderLibrary({ initialImports: twenty });

        const importButton = await screen.findByRole('button', {
            name: 'Importă problema Prețul apartamentelor',
        });
        expect(importButton).toBeDisabled();
        expect(within(importedSection()).getByText('20 din 20')).toBeInTheDocument();
        expect(
            within(searchSection()).getByText(
                'Ai atins limita de 20 de probleme importate pentru o rundă.',
            ),
        ).toBeInTheDocument();
    });

    it('removes an import after a confirmation, by the id of the copy', async () => {
        mocks.search.mockResolvedValue(
            found([libraryProblem({ id: 7, title: 'Cifre scrise de mână', imported: true })]),
        );
        mocks.removeImport.mockResolvedValue(undefined);
        renderLibrary({ initialImports: [imported()] });
        await screen.findByRole('button', { name: 'Importată: Cifre scrise de mână' });

        await userEvent.click(
            screen.getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
        );
        const dialog = await screen.findByRole('alertdialog', {
            name: 'Scoți „Cifre scrise de mână” din rundă?',
        });
        expect(dialog).toHaveTextContent(
            'Copia din runda ta va fi ștearsă. Problema din bibliotecă rămâne neschimbată',
        );
        expect(mocks.removeImport).not.toHaveBeenCalled();

        await userEvent.click(within(dialog).getByRole('button', { name: 'Scoate' }));

        // 901 is the copy in the round; 7 is the library problem it came from.
        expect(mocks.removeImport).toHaveBeenCalledWith(COMPETITION, 901);
        await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
        const section = importedSection();
        expect(within(section).queryByText('Cifre scrise de mână')).not.toBeInTheDocument();
        expect(within(section).getByText('0 din 20')).toBeInTheDocument();
        // The library problem can be imported again.
        expect(
            within(searchSection()).getByRole('button', {
                name: 'Importă problema Cifre scrise de mână',
            }),
        ).toBeEnabled();
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Problema a fost scoasă din rundă');
        // The row is gone, so the keyboard continues at the list's title.
        await waitFor(() =>
            expect(
                screen.getByRole('heading', { name: 'Importate în această rundă' }),
            ).toHaveFocus(),
        );
    });

    it('keeps the import when the organizer changes their mind', async () => {
        renderLibrary({ initialImports: [imported()] });

        await userEvent.click(
            screen.getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
        );
        const dialog = await screen.findByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Păstrează problema' }));

        await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
        expect(mocks.removeImport).not.toHaveBeenCalled();
        expect(within(importedSection()).getByText('Cifre scrise de mână')).toBeInTheDocument();
    });

    it('explains why an import can no longer be removed', async () => {
        mocks.removeImport.mockRejectedValue(refusal(409, 'LIBRARY_IMPORT_NOT_ALLOWED'));
        renderLibrary({ initialImports: [imported()] });

        await userEvent.click(
            screen.getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
        );
        const dialog = await screen.findByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Scoate' }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(
            'Problema nu mai poate fi scoasă: problemele importate se pot scoate doar înainte de începerea rundei.',
        );
        // The dialog stays open over the list, and the import is still in it.
        expect(
            screen.getByRole('button', {
                name: 'Scoate problema Cifre scrise de mână',
                hidden: true,
            }),
        ).toBeInTheDocument();
        expect(mocks.refresh).toHaveBeenCalled();
    });

    it('treats an import that is already gone as removed', async () => {
        mocks.removeImport.mockRejectedValue(refusal(404));
        renderLibrary({ initialImports: [imported()] });

        await userEvent.click(
            screen.getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
        );
        const dialog = await screen.findByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Scoate' }));

        await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
        expect(
            within(importedSection()).queryByText('Cifre scrise de mână'),
        ).not.toBeInTheDocument();
    });

    it('says when the library cannot be loaded and tries again on request', async () => {
        mocks.search.mockRejectedValueOnce(refusal(503));
        renderLibrary();

        const alert = await within(searchSection()).findByRole('alert');
        expect(alert).toHaveTextContent('Biblioteca nu a putut fi încărcată.');

        await userEvent.click(within(alert).getByRole('button', { name: 'Încearcă din nou' }));
        expect(await screen.findByText('O problemă găsită')).toBeInTheDocument();
    });

    it('says when the imported problems could not be loaded and tries again', async () => {
        mocks.listImports.mockResolvedValue([imported()]);
        renderLibrary({ initialImports: null });

        const alert = within(importedSection()).getByRole('alert');
        expect(alert).toHaveTextContent('Problemele importate nu au putut fi încărcate.');

        await userEvent.click(within(alert).getByRole('button', { name: 'Încearcă din nou' }));
        expect(
            await within(importedSection()).findByText('Cifre scrise de mână'),
        ).toBeInTheDocument();
    });

    it('only lists the imports of a round that can no longer import', () => {
        renderLibrary({ canImport: false, initialImports: [imported()] });

        expect(within(importedSection()).getByText('Cifre scrise de mână')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Scoate/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('search')).not.toBeInTheDocument();
        expect(mocks.search).not.toHaveBeenCalled();
    });

    it('shows nothing for a round that cannot import and imported nothing', () => {
        const { container } = renderLibrary({ canImport: false, initialImports: [] });

        expect(container).toBeEmptyDOMElement();
        expect(mocks.search).not.toHaveBeenCalled();
    });

    it('gives every control a tap target of at least 44px', async () => {
        renderLibrary({ initialImports: [imported()] });

        const controls = [
            await screen.findByRole('button', { name: 'Importă problema Prețul apartamentelor' }),
            screen.getByRole('button', { name: 'Scoate problema Cifre scrise de mână' }),
            screen.getByRole('button', { name: 'Caută' }),
            screen.getByRole('searchbox', { name: 'Titlul problemei' }),
            screen.getByRole('link', { name: /Prețul apartamentelor/ }),
        ];
        for (const control of controls) expect(control).toHaveClass('min-h-11');
    });
});
