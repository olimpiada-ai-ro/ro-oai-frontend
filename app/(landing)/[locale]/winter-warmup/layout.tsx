import type { Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import './winter-warmup.css';

export const viewport: Viewport = { themeColor: '#110b0e' };

// This public campaign has its own masthead, footer and artwork.
export default async function WinterLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    if (locale !== 'ro' && locale !== 'en') notFound();
    return (
        <html lang={locale} className="winter-warmup" data-scroll-behavior="smooth">
            <body>{children}</body>
        </html>
    );
}
