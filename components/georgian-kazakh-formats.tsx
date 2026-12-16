'use client';

import type { ReactNode } from 'react';
import dynamic from 'next/dynamic';

function Page({ children }: { children: ReactNode }) {
    return children;
}

/**
 * A Georgian or Kazakh page, drawn once the browser can write its dates and numbers. Chrome
 * cannot by itself, and what the server wrote would change as React takes over the page.
 *
 * It goes around the whole page, above every Suspense boundary: until the formats are here the
 * reader keeps what is on the screen, the server's page or, after a change of language, the
 * previous one. Should they never come, the page works with the dates the browser has.
 */
export const GeorgianKazakhFormats = dynamic(() =>
    import('@/lib/georgian-kazakh-intl')
        .then(({ supplyGeorgianAndKazakh }) => supplyGeorgianAndKazakh())
        .catch((error) => console.error('[i18n] No Georgian and Kazakh formats:', error))
        .then(() => Page),
);
