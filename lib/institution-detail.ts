import { cache } from 'react';

import { toInstitutionResponse } from '@/lib/api';
import { fetchPublicApi } from '@/lib/public-api';
import type { InstitutionResponse } from '@/lib/types';

/** A school as its page gets it. */
export type InstitutionLoadResult =
    { kind: 'found'; institution: InstitutionResponse } | { kind: 'not-found' } | { kind: 'error' };

/** The school an address names: an id of digits only, as the other pages take theirs. */
export function parseInstitutionId(value: string): number | null {
    if (!/^\d{1,15}$/.test(value)) return null;
    const id = Number(value);
    return id > 0 ? id : null;
}

/**
 * Reads a school on the server, once per request: its page and the page's metadata share the
 * answer, so that they always agree on whether the school exists. A school is public
 * and the same for everybody, so it is read without the visitor's session.
 */
export const loadInstitution = cache(
    async (institutionId: number): Promise<InstitutionLoadResult> => {
        try {
            const response = await fetchPublicApi(
                `${process.env.NEXT_PUBLIC_API_BASE_URL}/institutions/${institutionId}`,
                { cache: 'no-store' },
            );
            if (response.ok) {
                return {
                    kind: 'found',
                    institution: toInstitutionResponse(await response.json()),
                };
            }
            if (await isMissingSchool(response)) return { kind: 'not-found' };
            console.error(
                `[Institution] Reading school ${institutionId} failed with status ${response.status}`,
            );
        } catch (error) {
            console.error(`[Institution] Reading school ${institutionId} failed:`, error);
        }
        return { kind: 'error' };
    },
);

/** The API answers a school that does not exist with 400: "Institution with id … not found". */
async function isMissingSchool(response: Response): Promise<boolean> {
    if (response.status === 404) return true;
    if (response.status !== 400) return false;
    try {
        const body = (await response.json()) as { publicErrorMessage?: unknown };
        return /not found/i.test(String(body.publicErrorMessage ?? ''));
    } catch {
        return false;
    }
}
