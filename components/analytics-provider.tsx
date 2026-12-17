/**
 * Analytics Provider Component
 *
 * Client-side React component that initializes and manages analytics tracking.
 * Handles consent-aware initialization, page view tracking, and authentication integration.
 *
 * @example
 * ```tsx
 * import { AnalyticsProvider } from '@/components/analytics-provider';
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <AnalyticsProvider>
 *       {children}
 *     </AnalyticsProvider>
 *   );
 * }
 * ```
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
    analytics,
    getAnalyticsConfig,
    consentManager,
    GoogleAnalyticsProvider,
    GoogleTagManagerProvider,
    initWebVitalsTracking,
} from '@/lib/analytics';
import {
    containsArticleInvitationSecret,
    shouldSuppressInvitationAnalytics,
} from '@/lib/monitoring/sensitive-data';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from '@/lib/types';
import { whenTitleSettles } from '@/lib/analytics/page-title';
import { takeAuthEvent } from '@/lib/analytics/auth-events';
import { getContentGroup, getPageTemplate, setEventContext } from '@/lib/analytics/context';
import { useCurrentUser } from '@/components/providers/current-user-provider';
import { InteractionTracker } from '@/components/tracking/interaction-tracker';
import { useCompetitionData } from '@/components/competition-data-provider';
import { isAdminTestPage } from '@/lib/protected-routing';

// ============================================================================
// Types
// ============================================================================

interface AnalyticsProviderProps {
    children: React.ReactNode;
}

/** The locale a path is in: its first segment, or the default locale without one. */
function getPathLocale(pathname: string): string {
    const first = pathname.split('/').filter(Boolean)[0];
    return SUPPORTED_LOCALES.includes(first as Locale) ? first : DEFAULT_LOCALE;
}

// ============================================================================
// Error Boundary
// ============================================================================

interface ErrorBoundaryState {
    hasError: boolean;
    error?: Error;
}

class AnalyticsErrorBoundary extends React.Component<
    { children: React.ReactNode },
    ErrorBoundaryState
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
        console.error('[Analytics] Error boundary caught error:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            // Analytics failures should not break the app
            // Just render children without analytics
            console.warn('[Analytics] Analytics provider failed, continuing without analytics');
            return this.props.children;
        }

        return this.props.children;
    }
}

// ============================================================================
// Analytics Provider Component
// ============================================================================

/**
 * Analytics provider component
 * Initializes analytics tracking and manages page view tracking
 */
function AnalyticsProviderInner({ children }: AnalyticsProviderProps) {
    const pathname = usePathname();
    const routeParams = useParams();
    const searchParams = useSearchParams();
    const { data: session, status: sessionStatus } = useSession();
    const { user: currentUser } = useCurrentUser();
    const { testAccess } = useCompetitionData();

    // Where the visitor is, for every event that follows (see `lib/analytics/context`).
    // Set while rendering, not in an effect: the page below reports its own events in its
    // effects, and those run before this component's.
    const pageTemplate = getPageTemplate(pathname || '/', routeParams ?? {});
    setEventContext({
        pagePath: pathname || '/',
        pageTemplate,
        contentGroup: getContentGroup(pageTemplate),
        locale: getPathLocale(pathname || '/'),
    });
    const [initialized, setInitialized] = useState(false);
    const [consentGiven, setConsentGiven] = useState(false);
    const initializationAttempted = useRef(false);
    const lastTrackedPath = useRef<string | null>(null);
    const lastTrackedUrl = useRef<string | null>(null);
    const lastTrackedTitle = useRef<string | null>(null);
    const suppressAnalytics =
        isAdminTestPage(pathname, testAccess) ||
        shouldSuppressInvitationAnalytics(
            pathname,
            typeof window === 'undefined' ? undefined : window.location.href,
        );

    // ============================================================================
    // Initialization
    // ============================================================================

    useEffect(() => {
        if (suppressAnalytics) {
            return;
        }

        // Prevent double initialization
        if (initializationAttempted.current) {
            return;
        }

        initializationAttempted.current = true;

        const initializeAnalytics = async () => {
            try {
                const config = getAnalyticsConfig();

                // Check if analytics is enabled
                if (!config.enabled) {
                    console.log('[Analytics] Analytics disabled in configuration');
                    return;
                }

                // Initialize tracker
                await analytics.initialize(config);

                // Check consent
                const consent = consentManager.getConsent();
                const hasConsent = consent?.analytics === true;

                // If consent is required but not given, wait for consent
                if (config.consent.required && !hasConsent) {
                    console.log('[Analytics] Waiting for user consent');
                    setConsentGiven(false);
                    setInitialized(true);
                    return;
                }

                // Apply consent if available
                if (consent) {
                    analytics.setConsent({
                        analytics: consent.analytics,
                        marketing: consent.marketing,
                        functional: consent.functional,
                    });
                } else if (config.consent.defaultPreferences) {
                    // Use default preferences if no consent is set
                    analytics.setConsent({
                        analytics: config.consent.defaultPreferences.analytics || false,
                        marketing: config.consent.defaultPreferences.marketing || false,
                        functional: config.consent.defaultPreferences.functional || true,
                    });
                }

                // Initialize providers
                await initializeProviders(config);

                // The visitor had agreed before this page: what the page reported while
                // the tools were loading is sent now.
                analytics.start({ replayHeld: hasConsent });

                setConsentGiven(hasConsent);
                setInitialized(true);

                // Initialize web vitals tracking if consent is given
                if (hasConsent) {
                    initWebVitalsTracking();
                    console.log('[Analytics] Web Vitals tracking initialized');
                }

                console.log('[Analytics] Analytics initialized successfully');
            } catch (error) {
                console.error('[Analytics] Failed to initialize analytics:', error);
                setInitialized(true); // Mark as initialized even on error to prevent blocking
            }
        };

        initializeAnalytics();
    }, [suppressAnalytics]);

    // ============================================================================
    // Provider Initialization
    // ============================================================================

    const initializeProviders = async (config: ReturnType<typeof getAnalyticsConfig>) => {
        const providers: Promise<void>[] = [];

        // Initialize Google Analytics 4
        if (config.providers.googleAnalytics?.enabled) {
            try {
                const gaProvider = new GoogleAnalyticsProvider();
                providers.push(analytics.addProvider(gaProvider));
                console.log('[Analytics] Google Analytics 4 provider added');
            } catch (error) {
                console.error('[Analytics] Failed to add Google Analytics provider:', error);
            }
        }

        // Initialize Google Tag Manager
        if (config.providers.googleTagManager?.enabled) {
            try {
                const gtmProvider = new GoogleTagManagerProvider();
                providers.push(analytics.addProvider(gtmProvider));
                console.log('[Analytics] Google Tag Manager provider added');
            } catch (error) {
                console.error('[Analytics] Failed to add Google Tag Manager provider:', error);
            }
        }

        // Wait for all providers to initialize
        await Promise.allSettled(providers);
    };

    // ============================================================================
    // Consent Management
    // ============================================================================

    useEffect(() => {
        if (suppressAnalytics) return;

        // Listen for consent changes
        const unsubscribe = consentManager.onConsentChange((preferences) => {
            console.log('[Analytics] Consent changed:', preferences);

            // Update analytics consent
            analytics.setConsent({
                analytics: preferences.analytics,
                marketing: preferences.marketing,
                functional: preferences.functional,
            });

            if (!preferences.analytics) {
                setConsentGiven(false);
                return;
            }

            if (!initialized || consentGiven) {
                setConsentGiven(true);
                return;
            }

            // Consent was just granted: the providers are loaded now. Page views are held
            // back until they are ready, otherwise the view of the page the visitor
            // accepted on (the landing page, with its campaign parameters) would be sent
            // to nobody and lost.
            const config = getAnalyticsConfig();
            initializeProviders(config)
                .catch((error) => {
                    console.error(
                        '[Analytics] Failed to initialize providers after consent:',
                        error,
                    );
                })
                .finally(() => {
                    // Agreed just now: nothing from before the agreement is sent.
                    analytics.start({ replayHeld: false });
                    initWebVitalsTracking();
                    console.log('[Analytics] Web Vitals tracking initialized after consent');
                    setConsentGiven(true);
                });
        });

        return unsubscribe;
    }, [initialized, consentGiven, suppressAnalytics]);

    // ============================================================================
    // Authentication Integration
    // ============================================================================

    const sessionUserId = typeof session?.id === 'string' ? session.id : '';

    // Who the events are for: set while rendering, for the same reason as the page above.
    // While the session is still being read, nothing is said either way.
    if (sessionStatus === 'authenticated' && sessionUserId) {
        setEventContext({ isAuthenticated: true, userId: sessionUserId });
    } else if (sessionStatus === 'unauthenticated') {
        setEventContext({ isAuthenticated: false, userId: undefined });
    }

    // The user id is attached as soon as it is known; the tracker hands it to each
    // provider when that provider is ready.
    useEffect(() => {
        if (suppressAnalytics) return;

        try {
            if (sessionStatus === 'authenticated' && sessionUserId) {
                // The account id only. An email address must never reach Google Analytics
                // (its terms forbid personal data), and a shared placeholder would merge
                // every such visitor into one user.
                analytics.setUserProperties({ userId: sessionUserId });
            } else if (sessionStatus === 'unauthenticated') {
                analytics.clearUserProperties();
            }
        } catch (error) {
            console.error('[Analytics] Failed to set user properties:', error);
        }
    }, [sessionUserId, sessionStatus, suppressAnalytics]);

    // Sign-up or login, once per browser session, and only when the providers can
    // receive it (see takeAuthEvent for how the two are told apart).
    const currentUserId = currentUser?.userId ?? '';
    const currentUserJoinDate = currentUser?.joinDate ?? null;

    // What Analytics may know about the account beside its id: nothing that says who the
    // person is. The month the account was created groups users into cohorts; whether a
    // school is set tells organised users from the others.
    const signupMonth = /^\d{4}-\d{2}/.exec(currentUserJoinDate ?? '')?.[0];
    const hasInstitution = Boolean(currentUser?.institutionCountryCode);
    const interfaceLocale = getPathLocale(pathname || '/');
    useEffect(() => {
        if (suppressAnalytics) return;
        if (sessionStatus !== 'authenticated' || !sessionUserId) return;
        if (currentUserId !== sessionUserId) return;

        try {
            analytics.setUserProperties({
                userId: sessionUserId,
                signupMonth,
                hasInstitution,
                interfaceLocale,
            });
        } catch (error) {
            console.error('[Analytics] Failed to set user properties:', error);
        }
    }, [
        sessionUserId,
        sessionStatus,
        currentUserId,
        signupMonth,
        hasInstitution,
        interfaceLocale,
        suppressAnalytics,
    ]);
    useEffect(() => {
        if (suppressAnalytics || !initialized || !consentGiven) return;
        if (sessionStatus !== 'authenticated' || !sessionUserId) return;
        // The profile says when the account was created; wait for it.
        if (currentUserId !== sessionUserId) return;

        try {
            const eventName = takeAuthEvent(sessionUserId, currentUserJoinDate);
            if (!eventName) return;

            analytics.trackEvent({
                name: eventName,
                properties: {
                    method: 'keycloak',
                    timestamp: new Date().toISOString(),
                },
            });
            console.log(`[Analytics] ${eventName} tracked`);
        } catch (error) {
            console.error('[Analytics] Failed to track the authentication event:', error);
        }
    }, [
        sessionUserId,
        sessionStatus,
        currentUserId,
        currentUserJoinDate,
        initialized,
        consentGiven,
        suppressAnalytics,
    ]);

    // ============================================================================
    // Page View Tracking
    // ============================================================================

    useEffect(() => {
        // Don't track if not initialized or no consent
        if (suppressAnalytics || !initialized || !consentGiven) {
            return;
        }

        // Build full path with search params
        const url = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : '');

        // Invitation links are bearer credentials. A middleware exchange normally
        // removes them before render; this remains as defense in depth for any
        // fallback/error path and encoded login callback.
        if (containsArticleInvitationSecret(url)) {
            return;
        }

        // One page view for a page. A change of the query string alone (a filter of the
        // catalog, a tab of a problem) is the same page; those actions are reported as
        // events of their own, and counting the page again for each would make every
        // filtered list and every tabbed problem look visited several times.
        if (lastTrackedPath.current === pathname) {
            return;
        }

        lastTrackedPath.current = pathname;

        // The first view of a visit keeps the site the visitor came from. Later views are
        // navigations inside the platform: `document.referrer` never changes in a
        // single-page app, so the page before is reported instead.
        const previousUrl = lastTrackedUrl.current;
        lastTrackedUrl.current = new URL(url, window.location.origin).toString();

        // The page view is sent once the new page's <title> is in place, so that it is
        // not filed under the previous page's title. Navigating on before that does not
        // cancel it: every page that was opened is counted.
        whenTitleSettles(lastTrackedTitle.current, () => {
            try {
                const title = document.title || 'MLCompete';
                lastTrackedTitle.current = document.title;

                const rawReferrer = previousUrl ?? document.referrer;
                const referrer =
                    !rawReferrer || containsArticleInvitationSecret(rawReferrer)
                        ? undefined
                        : rawReferrer;

                analytics.trackPageView({
                    path: url,
                    title,
                    referrer,
                    locale: getPathLocale(pathname),
                });

                console.log('[Analytics] Page view tracked:', url);
            } catch (error) {
                console.error('[Analytics] Failed to track page view:', error);
            }
        });
    }, [pathname, searchParams, initialized, consentGiven, suppressAnalytics]);

    // ============================================================================
    // Render
    // ============================================================================

    return (
        <>
            {/* Clicks on marked elements and how far each page is read. */}
            {suppressAnalytics ? null : <InteractionTracker />}
            {children}
        </>
    );
}

/**
 * Analytics provider with error boundary
 */
export function AnalyticsProvider({ children }: AnalyticsProviderProps) {
    return (
        <AnalyticsErrorBoundary>
            <AnalyticsProviderInner>{children}</AnalyticsProviderInner>
        </AnalyticsErrorBoundary>
    );
}
