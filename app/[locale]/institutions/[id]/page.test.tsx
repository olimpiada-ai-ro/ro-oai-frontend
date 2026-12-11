import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SeasonBoard } from '@/lib/season-leaderboard';

const mocks = vi.hoisted(() => ({
    loadInstitution: vi.fn(),
    fetchSeasonBoard: vi.fn(),
    getSession: vi.fn(),
    view: vi.fn(),
    loadError: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
}));

vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
// The page itself, without the messages it sends to the browser (lib/message-namespaces.test.ts).
vi.mock('@/lib/page-messages', () => ({
    withMessages: (_namespaces: unknown, Route: unknown) => Route,
}));
vi.mock('@/lib/seo/page-metadata', () => ({ generateInstitutionMetadata: vi.fn() }));
vi.mock('@/lib/auth', () => ({ getSession: mocks.getSession }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/institution-detail', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/institution-detail')>()),
    loadInstitution: mocks.loadInstitution,
}));
vi.mock('@/lib/season-leaderboard', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/season-leaderboard')>()),
    fetchSeasonBoard: mocks.fetchSeasonBoard,
}));
// The view has its own tests; here only what the page hands it matters.
vi.mock('@/components/institution-detail-view', () => ({
    InstitutionDetailView: (props: Record<string, unknown>) => {
        mocks.view(props);
        return <div data-testid="school" />;
    },
    InstitutionLoadError: (props: Record<string, unknown>) => {
        mocks.loadError(props);
        return <div data-testid="load-error" />;
    },
}));

import InstitutionDetailPage from '@/app/[locale]/institutions/[id]/page';

const school = { id: 2060, name: 'Colegiul Național „Ion Creangă”', memberCount: 2 };
const board: SeasonBoard = {
    season: '2026-2027',
    start: '2026-09-01T00:00:00+03:00',
    end: '2027-09-01T00:00:00+03:00',
    entries: [],
};

async function renderPage(id: string, locale = 'ro') {
    render(await InstitutionDetailPage({ params: Promise.resolve({ id, locale }) }));
}

describe('the page of a school', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.loadInstitution.mockResolvedValue({ kind: 'found', institution: school });
        mocks.fetchSeasonBoard.mockResolvedValue(board);
        mocks.getSession.mockResolvedValue(null);
    });

    it('hands the view the school and its season leaderboard, both read on the server', async () => {
        await renderPage('2060', 'en');

        expect(screen.getByTestId('school')).toBeInTheDocument();
        expect(mocks.loadInstitution).toHaveBeenCalledWith(2060);
        expect(mocks.fetchSeasonBoard).toHaveBeenCalledWith('en', { institutionId: 2060 });
        expect(mocks.view).toHaveBeenCalledWith({
            institution: school,
            seasonBoard: board,
            locale: 'en',
            signedIn: false,
        });
    });

    it('tells the view whether the visitor is signed in', async () => {
        mocks.getSession.mockResolvedValue({ id: 'user-1' });

        await renderPage('2060');

        expect(mocks.view).toHaveBeenCalledWith(expect.objectContaining({ signedIn: true }));
    });

    it('still shows the school when its season leaderboard cannot be read', async () => {
        mocks.fetchSeasonBoard.mockRejectedValue(new Error('502'));

        await renderPage('2060');

        expect(mocks.view).toHaveBeenCalledWith(
            expect.objectContaining({ institution: school, seasonBoard: null }),
        );
    });

    it('is not found for a school that does not exist', async () => {
        mocks.loadInstitution.mockResolvedValue({ kind: 'not-found' });

        await expect(renderPage('99999999')).rejects.toThrow('NEXT_NOT_FOUND');
        expect(mocks.view).not.toHaveBeenCalled();
    });

    it('is not found for an address that names no school, without asking the API', async () => {
        for (const id of ['abc', '0', '-3', '1.5', '0x10']) {
            await expect(renderPage(id), id).rejects.toThrow('NEXT_NOT_FOUND');
        }
        expect(mocks.loadInstitution).not.toHaveBeenCalled();
    });

    it('offers to read again a school that could not be read', async () => {
        mocks.loadInstitution.mockResolvedValue({ kind: 'error' });

        await renderPage('2060', 'en');

        expect(screen.getByTestId('load-error')).toBeInTheDocument();
        expect(mocks.loadError).toHaveBeenCalledWith({ institutionId: 2060, locale: 'en' });
        expect(mocks.view).not.toHaveBeenCalled();
    });
});
