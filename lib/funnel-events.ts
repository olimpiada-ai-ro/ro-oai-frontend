import { getSession } from 'next-auth/react';

/**
 * Reports a dataset download to the backend, which records it as a first-party funnel
 * event (task M-02) for the signed-in account. The download link points straight at
 * object storage, so the backend would not see the click otherwise. Nothing is sent to
 * Google Analytics.
 *
 * Best effort: it never throws, retries or starts a sign-in or logout flow, so it cannot
 * get in the way of the download. Anonymous downloads are not reported, because they
 * cannot be tied to an account.
 */
export async function reportDatasetDownload(problemId: number | string): Promise<void> {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
    if (!apiBaseUrl) return;

    try {
        const session = await getSession({ broadcast: false });
        if (!session?.accessToken) return;

        await fetch(
            `${apiBaseUrl}/problems/${encodeURIComponent(String(problemId))}/dataset-downloads`,
            {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.accessToken}` },
                cache: 'no-store',
            },
        );
    } catch {
        // A lost event must never affect the student.
    }
}
