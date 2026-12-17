import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { InstitutionDetailView, InstitutionLoadError } from '@/components/institution-detail-view';
import { PlatformPageShell } from '@/components/platform-page-shell';
import { getSession } from '@/lib/auth';
import { loadInstitution, parseInstitutionId } from '@/lib/institution-detail';
import { fetchSeasonBoard } from '@/lib/season-leaderboard';
import { generateInstitutionMetadata } from '@/lib/seo/page-metadata';
import { withMessages } from '@/lib/page-messages';

type InstitutionDetailPageProps = {
    params: Promise<{ id: string; locale: string }>;
};

export async function generateMetadata({ params }: InstitutionDetailPageProps): Promise<Metadata> {
    const { id, locale } = await params;
    return generateInstitutionMetadata(id, locale);
}

/**
 * A school's page. The server reads the school and its season leaderboard, so that the HTML
 * holds them; a school that does not exist is not found.
 */
async function InstitutionDetailPage({ params }: InstitutionDetailPageProps) {
    const { id, locale } = await params;
    const institutionId = parseInstitutionId(id);
    if (institutionId === null) notFound();

    const [loaded, seasonBoard, session] = await Promise.all([
        loadInstitution(institutionId),
        // Without it the page still shows the school; the browser then reads the board.
        fetchSeasonBoard(locale, { institutionId }).catch((error: unknown) => {
            console.error('[Institution] Failed to load the season leaderboard:', error);
            return null;
        }),
        getSession(),
    ]);
    if (loaded.kind === 'not-found') notFound();

    return (
        <PlatformPageShell>
            {loaded.kind === 'found' ? (
                <InstitutionDetailView
                    institution={loaded.institution}
                    seasonBoard={seasonBoard}
                    locale={locale}
                    signedIn={Boolean(session?.id)}
                />
            ) : (
                <InstitutionLoadError institutionId={institutionId} locale={locale} />
            )}
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'leaderboard', 'problems', 'rankings', 'rating', 'stats'],
    InstitutionDetailPage,
);
