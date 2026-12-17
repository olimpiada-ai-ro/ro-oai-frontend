import type { Metadata } from 'next';
import { generateGenericOgImageUrl, getFullUrl, getOgLocale } from '@/lib/seo/config';

export function practiceMetadata(
    path: string,
    locale: 'ro' | 'en',
    heading: string,
    description: string,
    kind: 'problems' | 'competitions',
): Metadata {
    const title = `${heading} | MLCompete`;
    const canonical = getFullUrl(path, locale);
    const image = generateGenericOgImageUrl(heading, description, { kind });
    return {
        title,
        description,
        alternates: {
            canonical,
            languages: {
                ro: getFullUrl(path, 'ro'),
                en: getFullUrl(path, 'en'),
                'x-default': getFullUrl(path, 'en'),
            },
        },
        robots: {
            index: true,
            follow: true,
            googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
        },
        openGraph: {
            title,
            description,
            url: canonical,
            type: 'website',
            siteName: 'MLCompete',
            locale: getOgLocale(locale),
            alternateLocale: [getOgLocale(locale === 'ro' ? 'en' : 'ro')],
            images: [image],
        },
        twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
}
