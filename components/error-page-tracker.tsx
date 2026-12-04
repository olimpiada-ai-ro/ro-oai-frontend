'use client';

import { useEffect } from 'react';

import { consentManager } from '@/lib/analytics/consent';
import { AnalyticsEvents, sanitizeEventProperties } from '@/lib/analytics/events';
import { useGTMTracker } from '@/hooks/use-gtm-tracker';

/**
 * Reports the error a page failed with, when the visitor allowed analytics. The error page
 * loads it on demand: every page preloads that page, so the analytics system it needs stays
 * out of their first load (Q-11).
 */
export function ErrorPageTracker({ error }: { error: Error & { digest?: string } }) {
    const { trackEvent } = useGTMTracker();

    useEffect(() => {
        if (!consentManager.hasConsent('analytics')) return;
        try {
            const errorData = {
                event: AnalyticsEvents.ERROR_OCCURRED,
                category: 'error',
                errorType: error.name || 'RuntimeError',
                errorMessage: error.message || 'Unknown error',
                errorStack: error.stack?.substring(0, 500),
                errorDigest: error.digest,
                severity: 'critical',
            };

            trackEvent(sanitizeEventProperties(errorData));
        } catch (trackingError) {
            console.error('[Error Page] Failed to track error:', trackingError);
        }
    }, [error, trackEvent]);

    return null;
}
