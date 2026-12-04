import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetchApi: vi.fn(),
    fetchPublicApi: vi.fn(),
}));

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));
vi.mock('@/lib/public-api', () => ({ fetchPublicApi: mocks.fetchPublicApi }));

import {
    CompetitionHostingApiError,
    cloneCompetitionHostingRequest,
    cloneHostedCompetition,
    getLibraryImports,
    importLibraryProblem,
    normalizeHostedCompetition,
    previewCompetitionHostingMarkdown,
    removeLibraryImport,
    searchLibraryProblems,
} from '@/lib/competition-hosting/api';

const API = 'https://api.example.test';

/** A draft made by cloning: texts and settings, but no dates. */
const clonedDraft = {
    id: 58,
    name: 'Cupa de toamnă (copie)',
    shortDescription: 'O rundă de trei ore pentru cercul de informatică.',
    description: '## Despre rundă',
    rules: 'Lucrezi singur.',
    startTime: null,
    endTime: null,
    requestMode: 'COMPETITION_ONLY',
    competitionType: 'CLASSIC',
    isPrivate: true,
    allowPublicQuestions: false,
    commentsEnabled: true,
    selectionLimit: 2,
    status: 'DRAFT',
    version: 0,
    createdAt: '2026-12-04T10:00:00Z',
    updatedAt: '2026-12-04T10:00:00Z',
    permissions: {
        canEdit: true,
        canSubmit: true,
        canCancel: false,
        canResubmit: false,
        canDelete: true,
        canAddProblems: true,
    },
};

function refusal(status: number, errorCode: string | null, publicErrorMessage = 'Refused') {
    return Response.json({ errorCode, publicErrorMessage }, { status });
}

describe('organizer tools API (R-10)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.NEXT_PUBLIC_API_BASE_URL = API;
    });

    describe('cloning', () => {
        it('clones a hosting request into a new draft without dates', async () => {
            mocks.fetchApi.mockResolvedValue(Response.json(clonedDraft));

            const draft = await cloneCompetitionHostingRequest(11);

            const [url, init] = mocks.fetchApi.mock.calls[0];
            expect(url.toString()).toBe(`${API}/me/competition-hosting-requests/11/clone`);
            expect(init).toMatchObject({ method: 'POST' });
            expect(draft).toMatchObject({
                id: 58,
                name: 'Cupa de toamnă (copie)',
                status: 'DRAFT',
                access: 'PRIVATE',
                startTime: '',
                endTime: '',
                selectionLimit: 2,
                permissions: { canEdit: true, canDeleteDraft: true },
            });
        });

        it('clones a hosted competition into a hosting request, not a competition', async () => {
            mocks.fetchApi.mockResolvedValue(Response.json(clonedDraft));

            const draft = await cloneHostedCompetition(42);

            const [url, init] = mocks.fetchApi.mock.calls[0];
            expect(url.toString()).toBe(`${API}/me/hosted-competitions/42/clone`);
            expect(init).toMatchObject({ method: 'POST' });
            expect(draft.id).toBe(58);
            expect(draft.approvedCompetitionId).toBeNull();
        });

        it('reports the limit on creating requests with its status', async () => {
            mocks.fetchApi.mockResolvedValue(
                refusal(429, null, 'You can have at most 10 active competition hosting requests'),
            );

            const error = await cloneCompetitionHostingRequest(11).catch((caught) => caught);
            expect(error).toBeInstanceOf(CompetitionHostingApiError);
            expect(error).toMatchObject({ status: 429, code: undefined });
        });
    });

    describe('Markdown preview', () => {
        it('posts the text and returns the sanitized HTML', async () => {
            mocks.fetchApi.mockResolvedValue(Response.json({ html: '<h2>Despre rundă</h2>' }));

            await expect(previewCompetitionHostingMarkdown('## Despre rundă')).resolves.toBe(
                '<h2>Despre rundă</h2>',
            );
            const [url, init] = mocks.fetchApi.mock.calls[0];
            expect(url.toString()).toBe(`${API}/me/competition-hosting/preview`);
            expect(init).toMatchObject({ method: 'POST' });
            expect(JSON.parse(init.body)).toEqual({ markdown: '## Despre rundă' });
        });

        it('lets the caller tell the rate limit from other failures', async () => {
            mocks.fetchApi.mockResolvedValueOnce(refusal(429, null));
            await expect(previewCompetitionHostingMarkdown('x')).rejects.toMatchObject({
                status: 429,
            });
            mocks.fetchApi.mockResolvedValueOnce(refusal(400, null));
            await expect(previewCompetitionHostingMarkdown('x')).rejects.toMatchObject({
                status: 400,
            });
        });

        it('is empty when the answer holds no HTML', async () => {
            mocks.fetchApi.mockResolvedValue(Response.json({}));
            await expect(previewCompetitionHostingMarkdown('x')).resolves.toBe('');
        });
    });

    describe('library imports', () => {
        it('reads the permission that opens the library', () => {
            const hosted = (permissions: Record<string, boolean>) =>
                normalizeHostedCompetition({
                    id: 42,
                    name: 'Cupa de toamnă',
                    startTime: '2027-01-10T09:00:00Z',
                    endTime: '2027-01-10T12:00:00Z',
                    isPrivate: true,
                    permissions,
                }).permissions.canImportLibraryProblems;

            expect(hosted({ approvedHosting: true, canImportLibraryProblems: true })).toBe(true);
            expect(hosted({ approvedHosting: true, canImportLibraryProblems: false })).toBe(false);
            // A server from before the feature sends no such permission: closed.
            expect(hosted({ approvedHosting: true })).toBe(false);
        });

        it('searches the public library with paging', async () => {
            mocks.fetchApi.mockResolvedValue(
                Response.json({
                    content: [
                        {
                            id: 3,
                            title: 'Prețul apartamentelor',
                            difficulty: 'EASY',
                            skillTags: ['TABULAR'],
                            evaluationType: 'CSV',
                            imported: false,
                        },
                    ],
                    page: { size: 20, number: 1, totalElements: 21, totalPages: 2 },
                }),
            );

            await expect(
                searchLibraryProblems(42, { search: '  preț ', page: 1 }),
            ).resolves.toEqual({
                content: [
                    {
                        id: 3,
                        title: 'Prețul apartamentelor',
                        difficulty: 'EASY',
                        skillTags: ['TABULAR'],
                        evaluationType: 'CSV',
                        imported: false,
                    },
                ],
                page: { size: 20, number: 1, totalElements: 21, totalPages: 2 },
            });
            const url = mocks.fetchApi.mock.calls[0][0] as URL;
            expect(url.pathname).toBe('/me/hosted-competitions/42/library');
            expect(url.searchParams.get('search')).toBe('preț');
            expect(url.searchParams.get('page')).toBe('1');
            expect(url.searchParams.get('size')).toBe('20');
        });

        it('lists what a round has imported', async () => {
            mocks.fetchApi.mockResolvedValue(
                Response.json([
                    {
                        problemId: 901,
                        sourceProblemId: 3,
                        title: 'Prețul apartamentelor',
                        importedAt: '2026-12-04T10:00:00Z',
                    },
                ]),
            );

            await expect(getLibraryImports(42)).resolves.toEqual([
                {
                    problemId: 901,
                    sourceProblemId: 3,
                    title: 'Prețul apartamentelor',
                    importedAt: '2026-12-04T10:00:00Z',
                },
            ]);
            expect(mocks.fetchApi.mock.calls[0][0].toString()).toBe(
                `${API}/me/hosted-competitions/42/library-imports`,
            );
        });

        it('imports by the library problem and returns the copy', async () => {
            mocks.fetchApi.mockResolvedValue(
                Response.json({
                    problemId: 901,
                    sourceProblemId: 3,
                    title: 'Prețul apartamentelor',
                    importedAt: '2026-12-04T10:00:00Z',
                }),
            );

            await expect(importLibraryProblem(42, 3)).resolves.toMatchObject({
                problemId: 901,
                sourceProblemId: 3,
            });
            const [url, init] = mocks.fetchApi.mock.calls[0];
            expect(url.toString()).toBe(`${API}/me/hosted-competitions/42/library-imports`);
            expect(init).toMatchObject({ method: 'POST' });
            expect(JSON.parse(init.body)).toEqual({ problemId: 3 });
        });

        it.each(['LIBRARY_IMPORT_NOT_ALLOWED', 'LIBRARY_IMPORT_DUPLICATE', 'LIBRARY_IMPORT_LIMIT'])(
            'keeps the error code %s of a refused import',
            async (code) => {
                mocks.fetchApi.mockResolvedValue(refusal(409, code));

                await expect(importLibraryProblem(42, 3)).rejects.toMatchObject({
                    status: 409,
                    code,
                });
            },
        );

        it('removes an import by the id of the copy', async () => {
            mocks.fetchApi.mockResolvedValue(new Response(null, { status: 204 }));

            await expect(removeLibraryImport(42, 901)).resolves.toBeUndefined();
            const [url, init] = mocks.fetchApi.mock.calls[0];
            expect(url.toString()).toBe(`${API}/me/hosted-competitions/42/library-imports/901`);
            expect(init).toMatchObject({ method: 'DELETE' });
        });

        it('fails with the status when the library cannot be read', async () => {
            mocks.fetchApi.mockResolvedValue(refusal(404, null, 'Not found.'));
            await expect(getLibraryImports(42)).rejects.toMatchObject({ status: 404 });
            await expect(searchLibraryProblems(42)).rejects.toMatchObject({ status: 404 });
        });
    });
});
