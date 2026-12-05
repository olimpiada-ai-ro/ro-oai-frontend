import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { School } from 'lucide-react';

import { ClassJoin } from '@/components/classes/class-join';
import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'classes.join' });
    return {
        title: `${t('title')} - MLCompete`,
        robots: { index: false, follow: false },
        referrer: 'no-referrer',
    };
}

/**
 * Where a teacher's join link leads (task T-16). The page itself knows nothing about the
 * class: the token is in the address's fragment and only the browser reads it.
 */
async function ClassJoinPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale as Locale);
    const t = await getTranslations('classes.join');

    return (
        <PlatformPageShell>
            <PlatformPageHeader
                eyebrow={t('eyebrow')}
                icon={School}
                title={t('title')}
                description={t('description')}
            />
            <ClassJoin />
        </PlatformPageShell>
    );
}

export default withMessages(['classes'], ClassJoinPage);
