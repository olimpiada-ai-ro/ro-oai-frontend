import { fetchApi } from '@/lib/api';
import type { EmailVisibility, EmailVisibilitySource } from '@/lib/types';

export type EmailVisibilityUpdate = {
    enabled: boolean;
    source: EmailVisibilitySource | null;
    customEmail: string | null;
};

/** An HTTP error from the email visibility endpoints, keeping the status for the UI. */
export class EmailVisibilityError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
        this.name = 'EmailVisibilityError';
    }
}

const apiBase = () => process.env.NEXT_PUBLIC_API_BASE_URL;

async function readOrThrow<T>(response: Response): Promise<T> {
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new EmailVisibilityError(response.status, data?.message ?? response.statusText);
    }
    return (await response.json()) as T;
}

/** Turns email visibility on or off and chooses the address (owner only). */
export async function updateEmailVisibility(
    update: EmailVisibilityUpdate,
): Promise<EmailVisibility> {
    const response = await fetchApi(`${apiBase()}/profile/settings/email-visibility`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(update),
    });
    return readOrThrow<EmailVisibility>(response);
}

/** Sends the confirmation link for the other address again (rate limited). */
export async function resendEmailVisibilityConfirmation(): Promise<EmailVisibility> {
    const response = await fetchApi(`${apiBase()}/profile/settings/email-visibility/resend`, {
        method: 'POST',
    });
    return readOrThrow<EmailVisibility>(response);
}

/** Confirms the other address from the emailed link. No sign-in needed. */
export async function verifyPublicEmail(
    token: string,
): Promise<{ verified: boolean; username: string | null }> {
    const response = await fetch(`${apiBase()}/profile/public-email/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
    });
    return readOrThrow(response);
}
