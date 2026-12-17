import { notFound } from 'next/navigation';
import { cache } from 'react';
import { fetchApi } from '@/lib/api';
import type { Page } from '@/lib/types';

export type CatalogQuery = Record<string, string | string[] | undefined>;

// Metadata and the page use the same URL string as the per-request cache key.
// Parse once so neither consumer needs to read a Response body a second time.
export const loadArchivePage = cache(async function <T>(url: string) {
    const response = await fetchApi(url);
    if (!response.ok) throw new Error(`Archive request failed with status ${response.status}`);
    const data = (await response.json()) as Page<T>;
    return { data, headers: response.headers };
});

/** The first page and empty filtered searches are valid results. */
function archivePageNumber(query: CatalogQuery | undefined) {
    if (
        typeof query?.page !== 'string' ||
        !/^[1-9]\d*$/.test(query.page) ||
        Object.keys(query).some((key) => key !== 'page' && key !== 'size')
    )
        return null;
    return Number(query.page);
}

function outsideArchive(page: number, totalPages: number) {
    return Number.isSafeInteger(totalPages) && totalPages >= 0 && page >= totalPages;
}

/** Never suppress a page because the API failed or the page count was unavailable. */
export async function isMissingArchivePage(query: CatalogQuery | undefined, url: () => string) {
    const page = archivePageNumber(query);
    if (page === null) return false;
    try {
        const { data } = await loadArchivePage(url());
        return outsideArchive(page, data.page.totalPages);
    } catch {
        return false;
    }
}

/** Call outside the page's error handler so notFound() interrupts rendering. */
export function checkArchivePage(query: CatalogQuery | undefined, totalPages: number) {
    const page = archivePageNumber(query);
    if (page !== null && outsideArchive(page, totalPages)) notFound();
}
