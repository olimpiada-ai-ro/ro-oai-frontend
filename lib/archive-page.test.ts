import { describe, expect, it, vi } from 'vitest';
import { checkArchivePage, isMissingArchivePage, loadArchivePage } from './archive-page';

const fetchApi = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ fetchApi }));

// Vitest does not run inside a React Server Component request.
vi.mock('react', () => ({
    cache: (read: (url: string) => Promise<unknown>) => {
        const responses = new Map<string, Promise<unknown>>();
        return (url: string) => {
            if (!responses.has(url)) responses.set(url, read(url));
            return responses.get(url);
        };
    },
}));

vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error('not found');
    },
}));

describe('archive bounds', () => {
    it.each([
        ['20', 7],
        ['9', 3],
    ])('keeps the last page at size %s, rejects the next one', (size, count) => {
        expect(() => checkArchivePage({ page: String(count - 1), size }, count)).not.toThrow();
        expect(() => checkArchivePage({ page: String(count), size }, count)).toThrow('not found');
        expect(() => checkArchivePage({ page: '999' }, count)).toThrow('not found');
    });
    it('does not suppress the first page, searches, filters or a failed page count', () => {
        expect(() => checkArchivePage(undefined, 0)).not.toThrow();
        expect(() => checkArchivePage({ page: '0', size: '9' }, 0)).not.toThrow();
        expect(() =>
            checkArchivePage({ page: '1', size: '20', search: 'sample' }, 0),
        ).not.toThrow();
        expect(() => checkArchivePage({ page: '3', tag: 'nlp' }, 1)).not.toThrow();
        expect(() => checkArchivePage({ page: '1' }, NaN)).not.toThrow();
    });
});

describe('archive metadata', () => {
    it('shares the parsed list and its sort header across metadata and the page', async () => {
        const url = 'https://api.example.test/problems?page=6&size=20';
        const response = Response.json(
            { content: [{ id: 17 }], page: { totalPages: 7 } },
            {
                headers: { 'x-problem-sort': 'newest' },
            },
        );
        fetchApi.mockResolvedValueOnce(response);
        const [missing, page] = await Promise.all([
            isMissingArchivePage({ page: '6', size: '20' }, () => url),
            loadArchivePage<{ id: number }>(url),
        ]);
        expect(missing).toBe(false);
        expect(page.data.content[0].id).toBe(17);
        expect(page.headers.get('x-problem-sort')).toBe('newest');
        expect(fetchApi).toHaveBeenCalledTimes(1);
    });

    it('skips the page lookup for first pages and searches', async () => {
        const url = vi.fn();
        for (const query of [
            undefined,
            { page: '0' },
            { page: '9', tag: 'nlp' },
            { page: ['7', '8'] },
        ]) {
            expect(await isMissingArchivePage(query, url)).toBe(false);
        }
        expect(url).not.toHaveBeenCalled();
    });

    it('keeps metadata available when a page count is unknown', async () => {
        fetchApi.mockResolvedValueOnce(Response.json({ content: [], page: {} }));
        expect(await isMissingArchivePage({ page: '2' }, () => '/unknown')).toBe(false);
    });
});
