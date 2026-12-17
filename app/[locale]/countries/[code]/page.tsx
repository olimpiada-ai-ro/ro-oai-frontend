import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { CountryDetailView } from '@/components/country-detail-view';
import { PlatformPageShell } from '@/components/platform-page-shell';
import { getCountryOverview, getCountryCounties } from '@/lib/api';
import { countrySummary, countySummary } from '@/lib/country-display';
import { generateCountryDetailMetadata } from '@/lib/seo/page-metadata';
import { withMessages } from '@/lib/page-messages';

const loadCountry = cache(getCountryOverview);

type CountryDetailPageProps = {
    params: Promise<{ code: string; locale: string }>;
};

export async function generateMetadata({ params }: CountryDetailPageProps): Promise<Metadata> {
    const { code, locale } = await params;
    const countryCode = code.trim().toUpperCase();

    try {
        const overview = await loadCountry(countryCode);
        const metadata = await generateCountryDetailMetadata(countryCode, locale, overview);
        return toNextMetadata(metadata);
    } catch {
        const metadata = await generateCountryDetailMetadata(countryCode, locale);
        return toNextMetadata(metadata);
    }
}

function toNextMetadata(
    metadata: Awaited<ReturnType<typeof generateCountryDetailMetadata>>,
): Metadata {
    return {
        title: metadata.title,
        description: metadata.description,
        keywords: metadata.keywords,
        openGraph: metadata.openGraph,
        twitter: metadata.twitter,
        alternates: metadata.alternates,
        robots: metadata.robots,
    };
}

async function CountryDetailPage({ params }: CountryDetailPageProps) {
    const { code, locale } = await params;
    const normalizedCountryCode = code.trim().toUpperCase();

    if (!/^[A-Z]{2}$/.test(normalizedCountryCode)) {
        notFound();
    }

    if (code !== normalizedCountryCode) {
        permanentRedirect(`/${locale}/countries/${normalizedCountryCode}`);
    }

    const initialOverview = await loadCountry(normalizedCountryCode)
        .then(countrySummary)
        .catch((error: unknown) => {
            if (error instanceof Error && error.message === 'Country not found') notFound();
            // The client can retry when the API was temporarily unavailable.
            return undefined;
        });

    const initialCounties = initialOverview?.hasCountyBreakdown
        ? await getCountryCounties(normalizedCountryCode, true)
              .then((rows) => rows.filter((row) => row.code !== 'XX').map(countySummary))
              .catch(() => undefined)
        : undefined;

    return (
        <PlatformPageShell>
            <CountryDetailView
                key={normalizedCountryCode}
                countryCode={normalizedCountryCode}
                initialOverview={initialOverview}
                initialCounties={initialCounties}
            />
        </PlatformPageShell>
    );
}

export default withMessages(
    ['accessibility', 'counties', 'filters', 'rankings'],
    CountryDetailPage,
);
