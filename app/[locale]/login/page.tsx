import type { Metadata } from 'next';
import { SignIn } from '@/components/sign-in';
import { getServerLocale } from '@/lib/i18n-server';
import { generateLoginMetadata } from '@/lib/seo/page-metadata';
import { withMessages } from '@/lib/page-messages';

/**
 * Generate metadata for login page
 */
export async function generateMetadata(): Promise<Metadata> {
    const locale = await getServerLocale();
    const metadata = await generateLoginMetadata(locale);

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

async function LoginPage() {
    return <SignIn />;
}

export default withMessages(['auth'], LoginPage);
