import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    GoogleAnalyticsProvider,
    clearGoogleAnalyticsCookies,
    createGtag,
} from './google-analytics';

const MEASUREMENT_ID = 'G-TEST123456';

/** What gtag.js accepts as a command: the `arguments` object, never a plain array. */
function isArgumentsObject(value: unknown): boolean {
    return Object.prototype.toString.call(value) === '[object Arguments]';
}

function commands(): unknown[][] {
    return (window.dataLayer ?? [])
        .filter(isArgumentsObject)
        .map((entry) => Array.from(entry as ArrayLike<unknown>));
}

function commandsNamed(name: string): unknown[][] {
    return commands().filter((command) => command[0] === name);
}

/** A provider whose script "loads" at once, without touching the network. */
async function readyProvider(debug = false): Promise<GoogleAnalyticsProvider> {
    const provider = new GoogleAnalyticsProvider();
    vi.spyOn(
        provider as unknown as { loadScript: () => Promise<void> },
        'loadScript',
    ).mockResolvedValue();
    await provider.initialize({ measurementId: MEASUREMENT_ID, enabled: true, debug });
    return provider;
}

describe('GoogleAnalyticsProvider', () => {
    beforeEach(() => {
        window.dataLayer = [];
        delete window.gtag;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.dataLayer = [];
        delete window.gtag;
    });

    it('queues every command as an arguments object, which is all gtag.js reads', async () => {
        const provider = await readyProvider();
        provider.setConsent({ analytics: true, marketing: false, functional: true });
        provider.trackPageView({ path: '/ro/problems', title: 'Probleme' });
        provider.trackEvent({ name: 'problem_view', properties: { problemId: 7 } });

        expect(window.dataLayer!.length).toBeGreaterThan(0);
        // The regression of 14 July 2026: commands pushed as arrays are ignored by gtag.js,
        // so nothing was sent to Google Analytics for five months.
        expect(window.dataLayer!.filter(Array.isArray)).toEqual([]);
        expect(window.dataLayer!.every(isArgumentsObject)).toBe(true);
    });

    it('createGtag pushes the arguments object itself', () => {
        window.dataLayer = [];
        const gtag = createGtag();
        gtag('event', 'page_view', { page_path: '/ro' });

        expect(window.dataLayer).toHaveLength(1);
        expect(isArgumentsObject(window.dataLayer[0])).toBe(true);
        expect(Array.from(window.dataLayer[0])).toEqual([
            'event',
            'page_view',
            { page_path: '/ro' },
        ]);
    });

    it('denies every consent signal by default, before the tag is configured', async () => {
        await readyProvider();

        const all = commands();
        const defaultIndex = all.findIndex(
            (command) => command[0] === 'consent' && command[1] === 'default',
        );
        const configIndex = all.findIndex((command) => command[0] === 'config');

        expect(defaultIndex).toBeGreaterThanOrEqual(0);
        expect(configIndex).toBeGreaterThan(defaultIndex);
        expect(all[defaultIndex][2]).toMatchObject({
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'denied',
        });
    });

    it('configures the stream without an automatic page view', async () => {
        await readyProvider();

        const [config] = commandsNamed('config');
        expect(config[1]).toBe(MEASUREMENT_ID);
        expect(config[2]).toMatchObject({ send_page_view: false });
    });

    it('leaves debug_mode out unless debugging, because its presence alone turns it on', async () => {
        await readyProvider(false);
        expect(commandsNamed('config')[0][2]).not.toHaveProperty('debug_mode');

        window.dataLayer = [];
        await readyProvider(true);
        expect(commandsNamed('config')[0][2]).toMatchObject({ debug_mode: true });
    });

    it('sends the consent update with the Consent Mode v2 signals', async () => {
        const provider = await readyProvider();
        provider.setConsent({ analytics: true, marketing: false, functional: true });

        const update = commands().find(
            (command) => command[0] === 'consent' && command[1] === 'update',
        );
        expect(update?.[2]).toEqual({
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'granted',
            functionality_storage: 'granted',
            personalization_storage: 'denied',
            security_storage: 'granted',
        });
    });

    it('sends a page view with its location, title and referrer', async () => {
        const provider = await readyProvider();
        provider.trackPageView({
            path: '/en/problems/374',
            title: 'Your first model',
            referrer: 'https://www.google.com/',
            locale: 'en',
        });

        const event = commandsNamed('event').find((command) => command[1] === 'page_view');
        expect(event?.[2]).toEqual({
            page_path: '/en/problems/374',
            page_title: 'Your first model',
            page_referrer: 'https://www.google.com/',
            page_location: `${window.location.origin}/en/problems/374`,
            language: 'en',
        });
    });

    it('sets the user id without a second config, which would send another page view', async () => {
        const provider = await readyProvider();
        provider.setUserProperties({ userId: 'user-1' });

        expect(commandsNamed('config')).toHaveLength(1);
        expect(commandsNamed('set')).toContainEqual(['set', { user_id: 'user-1' }]);
    });

    it('sends nothing before it is initialized', () => {
        const provider = new GoogleAnalyticsProvider();
        provider.trackPageView({ path: '/ro', title: 'Acasă' });
        provider.trackEvent({ name: 'problem_view' });

        expect(window.dataLayer).toEqual([]);
    });
});

describe('clearGoogleAnalyticsCookies', () => {
    afterEach(() => {
        for (const name of ['_ga', '_ga_TEST123456', '_gid', 'mlcompete_consent', '_gallery']) {
            document.cookie = `${name}=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/`;
        }
    });

    it('removes the Google Analytics cookies and nothing else', () => {
        document.cookie = '_ga=GA1.1.1.1; Path=/';
        document.cookie = '_ga_TEST123456=GS1.1.1; Path=/';
        document.cookie = '_gid=GA1.1.2; Path=/';
        document.cookie = 'mlcompete_consent=kept; Path=/';
        document.cookie = '_gallery=kept; Path=/';

        clearGoogleAnalyticsCookies();

        const names = document.cookie
            .split(';')
            .map((cookie) => cookie.split('=')[0].trim())
            .filter(Boolean);
        expect(names).not.toContain('_ga');
        expect(names).not.toContain('_ga_TEST123456');
        expect(names).not.toContain('_gid');
        expect(names).toContain('mlcompete_consent');
        expect(names).toContain('_gallery');
    });

    it('is called when analytics consent is withdrawn', async () => {
        window.dataLayer = [];
        const provider = await readyProvider();
        document.cookie = '_ga=GA1.1.1.1; Path=/';

        provider.setConsent({ analytics: false, marketing: false, functional: true });

        expect(document.cookie).not.toContain('_ga=');
    });
});

describe('what Google Analytics is told about each event', () => {
    beforeEach(() => {
        window.dataLayer = [];
        delete window.gtag;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.dataLayer = [];
        delete window.gtag;
    });

    it('sends an event with the account id among its parameters, in snake_case', async () => {
        const provider = await readyProvider();

        provider.trackEvent({
            name: 'hint_reveal',
            properties: {
                problemId: '77',
                hintPosition: 2,
                pageTemplate: '/problems/[id]',
                isAuthenticated: true,
                userId: 'user-1',
                timestamp: '2026-12-09T10:00:00.000Z',
            },
        });

        expect(commandsNamed('event').at(-1)).toEqual([
            'event',
            'hint_reveal',
            {
                problem_id: '77',
                hint_position: 2,
                page_template: '/problems/[id]',
                is_authenticated: true,
                user_id: 'user-1',
            },
        ]);
    });

    it('says what kind of page a page view is for, and who sees it', async () => {
        const provider = await readyProvider();

        provider.trackPageView({
            path: '/ro/problems/77',
            title: 'Problema',
            locale: 'ro',
            pageTemplate: '/problems/[id]',
            contentGroup: 'problems',
            isAuthenticated: true,
            userId: 'user-1',
        });

        expect(commandsNamed('event').at(-1)?.[2]).toMatchObject({
            page_path: '/ro/problems/77',
            page_title: 'Problema',
            language: 'ro',
            page_template: '/problems/[id]',
            content_group: 'problems',
            is_authenticated: true,
            user_id: 'user-1',
        });
    });

    it('forgets the user on sign-out', async () => {
        const provider = await readyProvider();
        provider.setUserProperties({ userId: 'user-1', signupMonth: '2026-11' });

        expect(commandsNamed('set')).toContainEqual(['set', { user_id: 'user-1' }]);
        expect(commandsNamed('set')).toContainEqual([
            'set',
            'user_properties',
            { signup_month: '2026-11' },
        ]);

        provider.clearUser();

        const cleared = commandsNamed('set').at(-1) as [string, Record<string, unknown>];
        expect(cleared[0]).toBe('set');
        expect('user_id' in cleared[1]).toBe(true);
        expect(cleared[1].user_id).toBeUndefined();
    });
});
