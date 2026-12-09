import type { Metadata } from 'next';

import { InstitutionDetailView } from '@/components/institution-detail-view';
import { PlatformPageShell } from '@/components/platform-page-shell';
import { generateInstitutionMetadata } from '@/lib/seo/page-metadata';
import { withMessages } from '@/lib/page-messages';

type InstitutionDetailPageProps = {
    params: Promise<{ id: string; locale: string }>;
};

export async function generateMetadata({ params }: InstitutionDetailPageProps): Promise<Metadata> {
    const { id, locale } = await params;
    return generateInstitutionMetadata(id, locale);
}

async function InstitutionDetailPage({ params }: InstitutionDetailPageProps) {
    const { id } = await params;
    const institutionId = Number(id);

    return (
        <PlatformPageShell>
            <InstitutionDetailView
                institutionId={
                    Number.isInteger(institutionId) && institutionId > 0 ? institutionId : null
                }
            />
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'leaderboard', 'problems', 'rankings', 'rating', 'stats'],
    InstitutionDetailPage,
);
