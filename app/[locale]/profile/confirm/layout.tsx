import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { withMessages } from '@/lib/page-messages';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('settings');
    return {
        title: `${t('profileInfo')} - MLCompete`,
        robots: { index: false, follow: false },
    };
}

function ProfileConfirmationLayout({ children }: { children: React.ReactNode }) {
    return children;
}

// The page is a client component, so its layout sends its messages.
export default withMessages(['profileConfirmation'], ProfileConfirmationLayout);
