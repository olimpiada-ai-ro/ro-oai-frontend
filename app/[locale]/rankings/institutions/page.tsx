import { Building2 } from 'lucide-react';
import { unstable_rethrow } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { InstitutionRankingsView } from '@/components/institution-rankings-view';
import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { getInstitutionRankings } from '@/lib/api';
import { generateInstitutionRankingsMetadata } from '@/lib/seo/page-metadata';
import { getServerLocale } from '@/lib/i18n-server';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata() {
    const locale = await getServerLocale();
    return generateInstitutionRankingsMetadata(locale);
}

async function InstitutionRankingsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    // The rankings API treats limit=0 as the full public board. On failure
    // leave the client its usual loading, retry and error states.
    const [t, initialRankings] = await Promise.all([
        getTranslations(),
        getInstitutionRankings(undefined, 0).catch((error) => {
            unstable_rethrow(error);
            console.error('[InstitutionRankings] Could not load the public rankings:', error);
            return undefined;
        }),
    ]);

    return (
        <PlatformPageShell>
            <PlatformPageHeader
                eyebrow={t('hero.platformTitle')}
                icon={Building2}
                title={t('rankings.institutionTitle')}
                description={t('rankings.institutionDescription')}
            />
            <InstitutionRankingsView initialRankings={initialRankings} />
        </PlatformPageShell>
    );
}

export default withMessages(['accessibility', 'rankings'], InstitutionRankingsPage);
