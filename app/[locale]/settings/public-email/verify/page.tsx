import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PublicEmailVerifyView } from '@/components/settings/public-email-verify-view';
import { withMessages } from '@/lib/page-messages';

/**
 * Opened from the confirmation email sent to a contact address that a user wants to show
 * on their profile. The single-use token is in the query string, so the page is never
 * indexed and sends no referrer.
 */
export const metadata: Metadata = {
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};

function PublicEmailVerifyPage() {
    return (
        <Suspense fallback={null}>
            <PublicEmailVerifyView />
        </Suspense>
    );
}

export default withMessages(['publicEmailVerify'], PublicEmailVerifyPage);
