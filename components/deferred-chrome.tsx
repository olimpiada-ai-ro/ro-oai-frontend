'use client';

import dynamic from 'next/dynamic';

// What no page needs before it is interactive: analytics, both toast stacks and the consent
// banner, which decides on the client whether to show. They load right after the page
// becomes interactive instead of with it (Q-11).
const SonnerToaster = dynamic(() => import('@/components/ui/sonner').then((m) => m.Toaster), {
    ssr: false,
});
const RadixToaster = dynamic(() => import('@/components/ui/toaster').then((m) => m.Toaster), {
    ssr: false,
});
// Analytics only has side effects (page views, web vitals, consent-gated tags); it renders
// nothing, so it runs beside the page instead of around it, inside its own error boundary.
const Analytics = dynamic(
    () =>
        import('@/components/analytics-provider').then(({ AnalyticsProvider }) => {
            function DeferredAnalytics() {
                return <AnalyticsProvider>{null}</AnalyticsProvider>;
            }
            return DeferredAnalytics;
        }),
    { ssr: false },
);
const ConsentBanner = dynamic(
    () => import('@/components/consent-banner').then((m) => m.ConsentBanner),
    { ssr: false },
);

export function DeferredChrome() {
    return (
        <>
            <Analytics />
            <ConsentBanner />
            <RadixToaster />
            <SonnerToaster />
        </>
    );
}
