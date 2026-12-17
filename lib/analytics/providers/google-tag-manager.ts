/**
 * Google Tag Manager Provider
 *
 * Analytics provider implementation for Google Tag Manager (GTM).
 * Handles GTM script loading, dataLayer initialization, and event pushing.
 */

import { BaseAnalyticsProvider } from './base-provider';
import { toParameters } from './parameters';
import type {
    AnalyticsEvent,
    PageViewEvent,
    UserProperties,
    ConsentSettings,
    GoogleTagManagerConfig,
} from '../types';

/**
 * Google Tag Manager dataLayer interface
 */
declare global {
    interface Window {
        dataLayer?: any[];
    }
}

/**
 * GTM dataLayer event structure
 */
/**
 * Every event the site pushes for Tag Manager carries this prefix, as Tag Manager's own
 * carry `gtm.`. Google Analytics gets the same events from the site itself, under their
 * plain names; the prefix keeps a tag from mistaking one for the other and sending an
 * event to Analytics a second time.
 */
export const APP_EVENT_PREFIX = 'app.';

/**
 * Google Tag Manager Provider
 * Implements tracking for GTM using dataLayer
 */
export class GoogleTagManagerProvider extends BaseAnalyticsProvider {
    readonly id = 'google-tag-manager';
    readonly name = 'Google Tag Manager';

    private containerId: string = '';
    private gtmLoaded: boolean = false;

    /**
     * Initialize Google Tag Manager
     */
    async initialize(config: GoogleTagManagerConfig): Promise<void> {
        try {
            this.setStatus('initializing');
            this.config = config;

            if (!config.containerId) {
                throw new Error('Google Tag Manager container ID is required');
            }

            this.containerId = config.containerId;
            this.log('Initializing with container ID:', this.containerId);

            if (!this.isBrowser()) {
                throw new Error(
                    'Google Tag Manager can only be initialized in browser environment',
                );
            }

            // Initialize dataLayer
            window.dataLayer = window.dataLayer || [];

            // Push GTM initialization event
            this.pushToDataLayer({
                'gtm.start': new Date().getTime(),
                event: 'gtm.js',
            });

            // Load GTM script
            const scriptSrc = `https://www.googletagmanager.com/gtm.js?id=${this.containerId}${
                config.debug ? '&gtm_debug=true' : ''
            }`;
            await this.loadScript(scriptSrc, 'google-tag-manager-script');

            this.gtmLoaded = true;

            // Add noscript iframe for GTM (best practice)
            this.addNoScriptIframe();

            this.setStatus('ready');
            this.log('Initialized successfully');
        } catch (error) {
            this.logError('Initialization failed', error);
            this.setInitializationError(error as Error);
            throw error;
        }
    }

    /**
     * A page view, as an event Tag Manager can trigger on (`app.page_view`).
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

            const pageLocation = this.isBrowser()
                ? new URL(event.path, window.location.origin).toString()
                : undefined;

            this.pushAppEvent(
                'page_view',
                toParameters({
                    page_path: event.path,
                    page_title: event.title,
                    page_referrer: event.referrer,
                    page_location: pageLocation,
                    language: event.locale,
                    page_template: event.pageTemplate,
                    content_group: event.contentGroup,
                    is_authenticated: event.isAuthenticated,
                }),
                event.userId,
            );
        } catch (error) {
            this.logError('Failed to track page view', error);
        }
    }

    /**
     * An event, as one Tag Manager can trigger on: `app.problem_view` for `problem_view`.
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

            const { user_id: userId, ...parameters } = toParameters(event.properties || {});
            this.pushAppEvent(
                event.name,
                parameters,
                typeof userId === 'string' ? userId : undefined,
            );
        } catch (error) {
            this.logError('Failed to track event', error);
        }
    }

    /**
     * Who is signed in, for the tags of the container: `user_id` and `user_properties`
     * stay in the data layer until they are changed or cleared.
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

            const { userId, ...rest } = properties;
            this.pushToDataLayer({ user_properties: null });
            this.pushToDataLayer({
                event: `${APP_EVENT_PREFIX}user`,
                user_id: typeof userId === 'string' && userId ? userId : undefined,
                user_properties: toParameters(rest),
            });
        } catch (error) {
            this.logError('Failed to set user properties', error);
        }
    }

    /**
     * Forgets the user after signing out, so that no tag files what follows under the
     * account that was signed in.
     */
    clearUser(): void {
        try {
            if (!this.isReady()) return;
            this.pushToDataLayer({
                event: `${APP_EVENT_PREFIX}user`,
                user_id: undefined,
                user_properties: null,
            });
        } catch (error) {
            this.logError('Failed to clear the user', error);
        }
    }

    /**
     * Set consent preferences in GTM
     */
    setConsent(consent: ConsentSettings): void {
        try {
            if (!this.validateConsent(consent)) {
                return;
            }

            this.log('Setting consent', consent);

            // Push consent update to dataLayer
            this.pushToDataLayer({
                event: `${APP_EVENT_PREFIX}consent`,
                consent: {
                    analytics: consent.analytics,
                    marketing: consent.marketing,
                    functional: consent.functional,
                },
            });

            this.log('Consent updated');
        } catch (error) {
            this.logError('Failed to set consent', error);
        }
    }

    /**
     * Push custom variables to dataLayer
     * Allows setting custom GTM variables
     */
    setCustomVariable(key: string, value: any): void {
        try {
            if (!this.isReady()) {
                this.log('Provider not ready, skipping custom variable');
                return;
            }

            this.log('Setting custom variable', { key, value });

            this.pushToDataLayer({
                [key]: value,
            });
        } catch (error) {
            this.logError('Failed to set custom variable', error);
        }
    }

    /**
     * Push multiple custom variables to dataLayer
     */
    setCustomVariables(variables: Record<string, any>): void {
        try {
            if (!this.isReady()) {
                this.log('Provider not ready, skipping custom variables');
                return;
            }

            this.log('Setting custom variables', variables);

            this.pushToDataLayer(variables);
        } catch (error) {
            this.logError('Failed to set custom variables', error);
        }
    }

    /**
     * Perform health check
     */
    async healthCheck() {
        const baseCheck = await super.healthCheck();

        if (!this.gtmLoaded) {
            return {
                healthy: false,
                message: 'GTM script not loaded',
                lastCheck: new Date(),
            };
        }

        if (!window.dataLayer) {
            return {
                healthy: false,
                message: 'dataLayer not available',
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
        this.containerId = '';
        this.gtmLoaded = false;
    }

    // ============================================================================
    // Private Helper Methods
    // ============================================================================

    /**
     * Pushes one event of the site in the form the container's triggers and variables
     * read: the name under `event` (with the prefix) and `event_name` (without), the
     * parameters under `event_params`, the account id under `user_id`.
     *
     * Tag Manager merges what is pushed into what it already holds, so the parameters of
     * the event before would stick to this one where it has none of the same name. They
     * are cleared first.
     */
    private pushAppEvent(
        name: string,
        parameters: Record<string, string | number | boolean>,
        userId: string | undefined,
    ): void {
        this.pushToDataLayer({ event_params: null });
        this.pushToDataLayer({
            event: `${APP_EVENT_PREFIX}${name}`,
            event_name: name,
            event_params: parameters,
            user_id: userId,
        });
    }

    /**
     * Push data to GTM dataLayer
     */
    private pushToDataLayer(data: any): void {
        if (!this.isBrowser() || !window.dataLayer) {
            this.log('dataLayer not available, skipping push');
            return;
        }

        try {
            window.dataLayer.push(data);
            this.log('Pushed to dataLayer', data);
        } catch (error) {
            this.logError('Failed to push to dataLayer', error);
        }
    }

    /**
     * Add noscript iframe for GTM
     * Required for GTM to work when JavaScript is disabled
     */
    private addNoScriptIframe(): void {
        try {
            if (!this.isBrowser()) {
                return;
            }

            // Check if iframe already exists
            if (document.getElementById('google-tag-manager-noscript')) {
                return;
            }

            // Create noscript element
            const noscript = document.createElement('noscript');
            noscript.id = 'google-tag-manager-noscript';

            // Create iframe
            const iframe = document.createElement('iframe');
            iframe.src = `https://www.googletagmanager.com/ns.html?id=${this.containerId}`;
            iframe.height = '0';
            iframe.width = '0';
            iframe.style.display = 'none';
            iframe.style.visibility = 'hidden';

            noscript.appendChild(iframe);

            // Insert at the beginning of body
            if (document.body) {
                document.body.insertBefore(noscript, document.body.firstChild);
            }
        } catch (error) {
            this.logError('Failed to add noscript iframe', error);
        }
    }
}
