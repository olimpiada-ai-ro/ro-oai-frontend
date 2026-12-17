import { MapPinned } from 'lucide-react';
import { unstable_rethrow } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { CountyRankingsView } from '@/components/county-rankings-view';
import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { getCountyRankings } from '@/lib/api';
import { generateCountyRankingsMetadata } from '@/lib/seo/page-metadata';
import { getServerLocale } from '@/lib/i18n-server';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata() {
    const locale = await getServerLocale();
    return generateCountyRankingsMetadata(locale);
}

async function CountyRankingsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    // The rankings API treats limit=0 as the full public board. On failure
    // leave the client its usual loading, retry and error states.
    const [t, initialRankings] = await Promise.all([
        getTranslations(),
        getCountyRankings(0).catch((error) => {
            unstable_rethrow(error);
            console.error('[CountyRankings] Could not load the public rankings:', error);
            return undefined;
        }),
    ]);

    return (
        <PlatformPageShell>
            <PlatformPageHeader
                eyebrow={t('hero.platformTitle')}
                icon={MapPinned}
                title={t('rankings.countyTitle')}
                description={t('rankings.countyDescription')}
            />
            <CountyRankingsView initialRankings={initialRankings} />
        </PlatformPageShell>
    );
}

export default withMessages(['accessibility', 'rankings'], CountyRankingsPage);
