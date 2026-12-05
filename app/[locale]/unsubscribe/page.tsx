import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { UnsubscribeConfirm } from '@/components/unsubscribe-confirm';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('auth.unsubscribe');
    return {
        title: `${t('title')} - MLCompete`,
        robots: { index: false, follow: false },
        referrer: 'no-referrer',
    };
}

/** Where an unsubscribe link in an email leads (task S-25). */
async function UnsubscribePage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string | string[] }>;
}) {
    const { token } = await searchParams;
    return <UnsubscribeConfirm token={typeof token === 'string' ? token : ''} />;
}

export default withMessages(['auth'], UnsubscribePage);
