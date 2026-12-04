import type { AnalyticsEvent } from './types';

/**
 * Sends an analytics event, loading the tracker with the first one. For code that every page
 * loads (the header, the layout's providers), so that the analytics system stays out of the
 * pages' first load (Q-11). The tracker applies consent exactly as for `analytics.trackEvent`.
 * Await the result before leaving the page, or the event may be lost.
 */
export function trackEventLater(event: AnalyticsEvent): Promise<void> {
    return import('./tracker')
        .then(({ analytics }) => analytics.trackEvent(event))
        .catch((error) => {
            console.error('[Analytics] Could not load the tracker', error);
        });
}
