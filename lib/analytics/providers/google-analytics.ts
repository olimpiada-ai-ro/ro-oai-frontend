/**
 * Google Analytics 4 Provider
 *
 * Analytics provider implementation for Google Analytics 4 (GA4).
 * Handles gtag.js script loading, initialization, and event tracking.
 */

import { BaseAnalyticsProvider } from './base-provider';
import { toParameterName, toParameterValue } from './parameters';
import type {
    AnalyticsEvent,
    PageViewEvent,
    UserProperties,
    ConsentSettings,
    GoogleAnalyticsConfig,
} from '../types';

/**
 * Google Analytics 4 gtag.js interface
 */
declare global {
    interface Window {
        gtag?: (...args: any[]) => void;
        dataLayer?: any[];
    }
}

/**
 * GA4 consent mode mapping
 */
interface GA4ConsentMode {
    ad_storage: 'granted' | 'denied';
    /** Consent Mode v2: may user data be sent to Google for advertising. */
    ad_user_data: 'granted' | 'denied';
    /** Consent Mode v2: may the data be used for personalised advertising. */
    ad_personalization: 'granted' | 'denied';
    analytics_storage: 'granted' | 'denied';
    functionality_storage: 'granted' | 'denied';
    personalization_storage: 'granted' | 'denied';
    security_storage: 'granted' | 'denied';
}

/**
 * The global `gtag` function, exactly as Google's snippet defines it.
 *
 * gtag.js reads its commands from `dataLayer` and only recognises the `arguments` object
 * of this function. A real array (`dataLayer.push([...])`, or rest parameters) is taken for
 * something else and silently dropped: the script loads, no error is logged, and nothing is
 * ever sent to Google Analytics. That is how the platform stopped reporting on 14 July 2026.
 */
export function createGtag(): (...args: any[]) => void {
    return function gtag() {
        window.dataLayer!.push(arguments);
    };
}

/** Names of the first-party cookies Google Analytics sets (`_ga`, `_ga_<stream>`, ...). */
const GA_COOKIE_PATTERN = /^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/;

/**
 * Remove Google Analytics' cookies, for a visitor who withdraws consent. They are set on
 * the registrable domain, so each parent domain is tried as well as the host itself.
 */
export function clearGoogleAnalyticsCookies(): void {
    if (typeof document === 'undefined') return;

    const names = document.cookie
        .split(';')
        .map((cookie) => cookie.split('=')[0].trim())
        .filter((name) => GA_COOKIE_PATTERN.test(name));
    if (names.length === 0) return;

    const labels = window.location.hostname.split('.');
    const domains = [''];
    for (let i = 0; i < labels.length - 1; i++) {
        domains.push(`; Domain=.${labels.slice(i).join('.')}`);
    }

    for (const name of names) {
        for (const domain of domains) {
            document.cookie = `${name}=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/${domain}`;
        }
    }
}

/**
 * Google Analytics 4 Provider
 * Implements tracking for GA4 using gtag.js
 */
export class GoogleAnalyticsProvider extends BaseAnalyticsProvider {
    readonly id = 'google-analytics';
    readonly name = 'Google Analytics 4';

    private measurementId: string = '';
    private gtagLoaded: boolean = false;

    /**
     * Initialize Google Analytics 4
     */
    async initialize(config: GoogleAnalyticsConfig): Promise<void> {
        try {
            this.setStatus('initializing');
            this.config = config;

            if (!config.measurementId) {
                throw new Error('Google Analytics measurement ID is required');
            }

            this.measurementId = config.measurementId;
            this.log('Initializing with measurement ID:', this.measurementId);

            if (!this.isBrowser()) {
                throw new Error('Google Analytics can only be initialized in browser environment');
            }

            // Initialize dataLayer
            window.dataLayer = window.dataLayer || [];

            // Define gtag function (see createGtag for why it must not be rewritten)
            window.gtag = createGtag();

            // Set default consent mode (denied until user consents)
            this.gtag('consent', 'default', {
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied',
                analytics_storage: 'denied',
                functionality_storage: 'granted',
                personalization_storage: 'denied',
                security_storage: 'granted',
                wait_for_update: 500,
            });

            // Load gtag.js script
            const scriptSrc = `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`;
            await this.loadScript(scriptSrc, 'google-analytics-script');

            this.gtagLoaded = true;

            // Configure GA4
            this.gtag('js', new Date());
            this.gtag('config', this.measurementId, {
                // Page views are sent by trackPageView, so that links which carry a secret
                // (invitations) are never reported. For the same reason the stream's
                // "Page changes based on browser history events" must stay off in Google
                // Analytics (Admin, Data streams, Enhanced measurement, Page views).
                send_page_view: false,
                cookie_flags: 'SameSite=None;Secure', // Cookie security
                // Google Analytics turns debug mode on when the parameter is present,
                // whatever its value, so it is left out unless wanted.
                ...(config.debug ? { debug_mode: true } : {}),
            });

            this.setStatus('ready');
            this.log('Initialized successfully');
        } catch (error) {
            this.logError('Initialization failed', error);
            this.setInitializationError(error as Error);
            throw error;
        }
    }

    /**
     * Track page view in GA4
     */
    trackPageView(event: PageViewEvent): void {
        try {
            if (!this.isReady()) {
                this.log('Provider not ready, skipping page view');
                return;
            }

            if (!this.validatePageView(event)) {
                return;
            }

            this.log('Tracking page view', event);

            // Send page_view event to GA4
            const pageLocation = this.isBrowser()
                ? new URL(event.path, window.location.origin).toString()
                : undefined;
            this.gtag('event', 'page_view', {
                page_path: event.path,
                page_title: event.title,
                page_referrer: event.referrer,
                page_location: pageLocation,
                language: event.locale,
                // The kind of page and its section, so that reports can add up "all
                // problem pages" (`content_group` is Analytics' own name for the section).
                page_template: event.pageTemplate,
                content_group: event.contentGroup,
                is_authenticated: event.isAuthenticated,
                user_id: event.userId,
            });
        } catch (error) {
            this.logError('Failed to track page view', error);
        }
    }

    /**
     * Track custom event in GA4
     */
    trackEvent(event: AnalyticsEvent): void {
        try {
            if (!this.isReady()) {
                this.log('Provider not ready, skipping event');
                return;
            }

            if (!this.validateEvent(event)) {
                return;
            }

            this.log('Tracking event', event);

            // Convert event properties to GA4 format
            const eventParams = this.convertEventProperties(event.properties || {});

            // Send event to GA4
            this.gtag('event', event.name, eventParams);
        } catch (error) {
            this.logError('Failed to track event', error);
        }
    }

    /**
     * Set user properties in GA4
     */
    setUserProperties(properties: UserProperties): void {
        try {
            if (!this.isReady()) {
                this.log('Provider not ready, skipping user properties');
                return;
            }

            if (!this.validateUserProperties(properties)) {
                return;
            }

            this.log('Setting user properties', properties);

            // Set user ID if provided. `set` applies it to the events that follow; a second
            // `config` call would also send a page view of its own.
            if (properties.userId) {
                this.gtag('set', { user_id: properties.userId });
            }

            // Set custom user properties
            const userProps = this.convertUserProperties(properties);
            if (Object.keys(userProps).length > 0) {
                this.gtag('set', 'user_properties', userProps);
            }
        } catch (error) {
            this.logError('Failed to set user properties', error);
        }
    }

    /**
     * Forgets the user after signing out: without this, everything the next visitor does
     * in the same tab would be filed under the account that was signed in.
     *
     * `undefined`, not `null`: seen in the requests gtag.js sends, `undefined` takes the
     * user id out of them, while `null` leaves an empty one in.
     */
    clearUser(): void {
        try {
            if (!this.isReady()) return;
            this.gtag('set', { user_id: undefined });
        } catch (error) {
            this.logError('Failed to clear the user', error);
        }
    }

    /**
     * Set consent preferences in GA4
     */
    setConsent(consent: ConsentSettings): void {
        try {
            if (!this.validateConsent(consent)) {
                return;
            }

            this.log('Setting consent', consent);

            // Convert to GA4 consent mode format
            const consentMode: GA4ConsentMode = {
                ad_storage: consent.marketing ? 'granted' : 'denied',
                ad_user_data: consent.marketing ? 'granted' : 'denied',
                ad_personalization: consent.marketing ? 'granted' : 'denied',
                analytics_storage: consent.analytics ? 'granted' : 'denied',
                functionality_storage: consent.functional ? 'granted' : 'denied',
                personalization_storage: consent.marketing ? 'granted' : 'denied',
                security_storage: 'granted', // Always granted for security
            };

            // Update consent mode
            this.gtag('consent', 'update', consentMode);

            if (!consent.analytics) {
                clearGoogleAnalyticsCookies();
            }

            this.log('Consent updated', consentMode);
        } catch (error) {
            this.logError('Failed to set consent', error);
        }
    }

    /**
     * Perform health check
     */
    async healthCheck() {
        const baseCheck = await super.healthCheck();

        if (!this.gtagLoaded) {
            return {
                healthy: false,
                message: 'gtag.js script not loaded',
                lastCheck: new Date(),
            };
        }

        if (!window.gtag) {
            return {
                healthy: false,
                message: 'gtag function not available',
                lastCheck: new Date(),
            };
        }

        return baseCheck;
    }

    /**
     * Reset provider state
     */
    reset(): void {
        super.reset();
        this.measurementId = '';
        this.gtagLoaded = false;
    }

    // ============================================================================
    // Private Helper Methods
    // ============================================================================

    /**
     * Call gtag function
     */
    private gtag(...args: any[]): void {
        if (!this.isBrowser() || !window.gtag) {
            this.log('gtag not available, skipping call');
            return;
        }

        try {
            window.gtag(...args);
        } catch (error) {
            this.logError('gtag call failed', error);
        }
    }

    /**
     * Convert event properties to GA4 format
     * GA4 has specific naming conventions and limits
     */
    private convertEventProperties(properties: Record<string, any>): Record<string, any> {
        const converted: Record<string, any> = {};

        for (const [key, value] of Object.entries(properties)) {
            // Analytics stamps every event itself; a second timestamp only takes the
            // place of a parameter that says something.
            if (key === 'timestamp') continue;

            // Convert key to GA4 format (lowercase with underscores)
            const ga4Key = this.toGA4ParameterName(key);

            // Convert value to GA4-compatible type
            const ga4Value = this.toGA4ParameterValue(value);

            if (ga4Value !== undefined) {
                converted[ga4Key] = ga4Value;
            }
        }

        return converted;
    }

    /**
     * Convert user properties to GA4 format
     */
    private convertUserProperties(properties: UserProperties): Record<string, any> {
        const converted: Record<string, any> = {};

        for (const [key, value] of Object.entries(properties)) {
            // Skip userId as it's handled separately
            if (key === 'userId') {
                continue;
            }

            // Convert key to GA4 format
            const ga4Key = this.toGA4ParameterName(key);

            // Convert value to GA4-compatible type
            const ga4Value = this.toGA4ParameterValue(value);

            if (ga4Value !== undefined) {
                converted[ga4Key] = ga4Value;
            }
        }

        return converted;
    }

    /**
     * Convert parameter name to GA4 format
     * GA4 parameter names must be lowercase with underscores
     */
    private toGA4ParameterName(name: string): string {
        return toParameterName(name);
    }

    /**
     * Convert parameter value to GA4-compatible type
     * GA4 supports: string, number, boolean
     */
    private toGA4ParameterValue(value: any): string | number | boolean | undefined {
        return toParameterValue(value);
    }
}
