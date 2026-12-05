import { fetchApi } from '@/lib/api';

/** An editorial a student can open (task T-20): a round's official one or a community one. */
export type EditorialReadTarget =
    | { kind: 'competition'; competitionId: number }
    | { kind: 'article'; slug: string };

export function editorialReadKey(target: EditorialReadTarget): string {
    return target.kind === 'competition'
        ? `competition:${target.competitionId}`
        : `article:${target.slug}`;
}

/** Tells the backend that the student read an editorial; failures are ignored. */
export async function markEditorialRead(target: EditorialReadTarget): Promise<void> {
    const base = process.env.NEXT_PUBLIC_API_BASE_URL;
    const url =
        target.kind === 'competition'
            ? `${base}/competitions/${target.competitionId}/editorial/read`
            : `${base}/articles/${encodeURIComponent(target.slug)}/read`;
    try {
        await fetchApi(url, { method: 'POST' });
    } catch {
        // A missed read only delays an achievement.
    }
}
