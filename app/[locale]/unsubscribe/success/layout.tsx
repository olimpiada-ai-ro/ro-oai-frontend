import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { withMessages } from '@/lib/page-messages';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('auth.unsubscribeSuccess');
    return {
        title: `${t('title')} - MLCompete`,
        robots: { index: false, follow: false },
    };
}

function UnsubscribeSuccessLayout({ children }: { children: React.ReactNode }) {
    return children;
}

// The page is a client component, so its layout sends its messages.
export default withMessages(['auth'], UnsubscribeSuccessLayout);
