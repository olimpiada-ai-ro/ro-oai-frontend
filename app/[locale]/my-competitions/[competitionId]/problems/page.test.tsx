import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';
import type { HostedCompetition, LibraryImport } from '@/lib/competition-hosting';

const mocks = vi.hoisted(() => ({
    getCompetition: vi.fn(),
    getProposals: vi.fn(),
    getImports: vi.fn(),
    rethrow: vi.fn(),
    library: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
    getTranslations: vi.fn(async (namespace: 'competitionHosting') =>
        createTranslator({ locale: 'ro', messages: roMessages, namespace }),
    ),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn(), unstable_rethrow: mocks.rethrow }));
// The page itself, without the messages it sends to the browser (lib/message-namespaces.test.ts).
vi.mock('@/lib/page-messages', () => ({
    withMessages: (_namespaces: unknown, Route: unknown) => Route,
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/competition-hosting', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/competition-hosting')>()),
    getMyHostedCompetition: mocks.getCompetition,
    getHostedCompetitionProblemProposals: mocks.getProposals,
    getLibraryImports: mocks.getImports,
}));
// The interactive part has its own tests; here only what the page hands it matters.
vi.mock('@/components/competition-hosting/library-imports', () => ({
    LibraryImports: (props: {
        competitionId: number;
        canImport: boolean;
        initialImports: LibraryImport[] | null;
    }) => {
        mocks.library(props);
        return <div data-testid="library-imports" />;
    },
}));

import HostedCompetitionProblemsPage from '@/app/[locale]/my-competitions/[competitionId]/problems/page';

function hosted(overrides: Partial<HostedCompetition> = {}): HostedCompetition {
    return {
        id: 42,
        name: 'Cupa de toamnă',
        shortDescription: '',
        description: '',
        rules: '',
        startTime: '2099-01-10T09:00:00Z',
        endTime: '2099-01-10T12:00:00Z',
        competitionType: 'CLASSIC',
        access: 'PRIVATE',
        lifecycle: 'UPCOMING',
        allowPublicQuestions: false,
        commentsEnabled: true,
        selectionLimit: 1,
        participantCount: 0,
        pendingInvitationCount: 0,
        problemCount: 0,
        problems: [],
        permissions: {
            approvedHosting: true,
            canEditContent: true,
            canEditSchedule: true,
            canSubmitProblems: true,
            canManageParticipants: true,
            canInviteParticipants: true,
            canImportLibraryProblems: true,
        },
        version: 1,
        createdAt: null,
        updatedAt: null,
        ...overrides,
    };
}

const oneImport: LibraryImport = {
    problemId: 901,
    sourceProblemId: 7,
    title: 'Cifre scrise de mână',
    importedAt: '2026-12-04T10:30:00Z',
};

function closed(overrides: Partial<HostedCompetition> = {}): HostedCompetition {
    const competition = hosted(overrides);
    return {
        ...competition,
        permissions: { ...competition.permissions, canImportLibraryProblems: false },
    };
}

async function renderPage() {
    render(
        await HostedCompetitionProblemsPage({
            params: Promise.resolve({ locale: 'ro', competitionId: '42' }),
            searchParams: Promise.resolve({}),
        }),
    );
}

describe('the library section of a hosted round (R-10)', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
        mocks.getProposals.mockResolvedValue([]);
        mocks.getImports.mockResolvedValue([oneImport]);
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('opens the library for a private round that has not started', async () => {
        mocks.getCompetition.mockResolvedValue(hosted());
        await renderPage();

        expect(
            screen.getByRole('heading', { level: 2, name: 'Probleme din bibliotecă' }),
        ).toBeInTheDocument();
        // Importing has a consequence the organizer reads before importing.
        expect(
            screen.getByText(
                'O rundă cu probleme importate trebuie să rămână privată: cât timp le are, nu poate fi făcută publică.',
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByText('Importul nu este disponibil pentru această rundă'),
        ).not.toBeInTheDocument();
        expect(mocks.getImports).toHaveBeenCalledWith(42);
        expect(mocks.library).toHaveBeenCalledWith({
            competitionId: 42,
            canImport: true,
            initialImports: [oneImport],
        });
    });

    it.each([
        ['a public round', { access: 'PUBLIC' as const }, 'Runda aceasta este publică.'],
        [
            'a round that started',
            { lifecycle: 'ONGOING' as const },
            'Runda aceasta a început deja.',
        ],
        ['a round that ended', { lifecycle: 'ENDED' as const }, 'Runda aceasta a început deja.'],
    ])('explains why %s cannot import', async (_name, overrides, reason) => {
        mocks.getCompetition.mockResolvedValue(closed(overrides));
        await renderPage();

        expect(
            screen.getByText('Importul nu este disponibil pentru această rundă'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                `Importul din bibliotecă funcționează doar pentru rundele private care nu au început încă. ${reason}`,
            ),
        ).toBeInTheDocument();
        // What was imported earlier is still listed, but can no longer be changed.
        expect(mocks.library).toHaveBeenCalledWith({
            competitionId: 42,
            canImport: false,
            initialImports: [oneImport],
        });
    });

    it('says when the hosting itself is not approved yet', async () => {
        const competition = closed();
        mocks.getCompetition.mockResolvedValue({
            ...competition,
            permissions: { ...competition.permissions, approvedHosting: false },
        });
        await renderPage();

        expect(
            screen.getByText(/Găzduirea acestei runde nu a fost încă aprobată\./),
        ).toBeInTheDocument();
    });

    it('gives only the general rule when the round itself does not show the reason', async () => {
        mocks.getCompetition.mockResolvedValue(closed());
        await renderPage();

        expect(
            screen.getByText(
                'Importul din bibliotecă funcționează doar pentru rundele private care nu au început încă.',
            ),
        ).toBeInTheDocument();
    });

    it('lets the section say so when the imports cannot be loaded', async () => {
        mocks.getCompetition.mockResolvedValue(hosted());
        mocks.getImports.mockRejectedValue(new Error('offline'));
        await renderPage();

        // Redirects and not-found answers raised while loading are passed on, not swallowed.
        expect(mocks.rethrow).toHaveBeenCalled();
        expect(mocks.library).toHaveBeenCalledWith({
            competitionId: 42,
            canImport: true,
            initialImports: null,
        });
    });

    it('does not show an error for imports it cannot read when importing is closed anyway', async () => {
        mocks.getCompetition.mockResolvedValue(closed({ access: 'PUBLIC' }));
        mocks.getImports.mockRejectedValue(new Error('not found'));
        await renderPage();

        expect(mocks.library).toHaveBeenCalledWith({
            competitionId: 42,
            canImport: false,
            initialImports: [],
        });
    });
});
