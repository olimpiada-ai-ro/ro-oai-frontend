import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getEventContext, resetEventContext, setEventContext } from './context';
import { AnalyticsTracker } from './tracker';
import type {
    AnalyticsConfig,
    AnalyticsEvent,
    AnalyticsProvider,
    PageViewEvent,
    UserProperties,
} from './types';

const config: AnalyticsConfig = {
    enabled: true,
    debug: false,
    providers: {},
    consent: { required: true },
};

/** A provider that only remembers what it was given. */
function recordingProvider() {
    const seen = {
        events: [] as AnalyticsEvent[],
        pageViews: [] as PageViewEvent[],
        users: [] as UserProperties[],
        cleared: 0,
    };
    const provider: AnalyticsProvider = {
        id: 'recording',
        name: 'Recording',
        initialize: async () => {},
        trackEvent: (event) => void seen.events.push(event),
        trackPageView: (event) => void seen.pageViews.push(event),
        setUserProperties: (properties) => void seen.users.push({ ...properties }),
        setConsent: () => {},
        clearUser: () => void (seen.cleared += 1),
    };
    return { provider, seen };
}

/** A tracker with its provider loaded and the visitor's choice known, not yet started. */
async function loadedTracker(analyticsConsent = true) {
    const tracker = new AnalyticsTracker();
    await tracker.initialize(config);
    const recording = recordingProvider();
    await tracker.addProvider(recording.provider);
    tracker.setConsent({ analytics: analyticsConsent, marketing: false, functional: true });
    return { tracker, ...recording };
}

async function readyTracker(analyticsConsent = true) {
    const loaded = await loadedTracker(analyticsConsent);
    loaded.tracker.start({ replayHeld: true });
    return loaded;
}

describe('AnalyticsTracker', () => {
    beforeEach(() => resetEventContext());
    afterEach(() => resetEventContext());

    it('adds where the event happened and for whom to every event', async () => {
        const { tracker, seen } = await readyTracker();
        setEventContext({
            pagePath: '/ro/problems/77',
            pageTemplate: '/problems/[id]',
            contentGroup: 'problems',
            locale: 'ro',
            isAuthenticated: true,
            userId: 'user-1',
        });

        tracker.trackEvent({
            name: 'hint_reveal',
            properties: { problemId: '77', hintPosition: 2 },
        });

        expect(seen.events).toHaveLength(1);
        expect(seen.events[0].properties).toEqual({
            pagePath: '/ro/problems/77',
            pageTemplate: '/problems/[id]',
            contentGroup: 'problems',
            locale: 'ro',
            isAuthenticated: true,
            userId: 'user-1',
            problemId: '77',
            hintPosition: 2,
        });
    });

    it('lets the caller say otherwise', async () => {
        const { tracker, seen } = await readyTracker();
        setEventContext({ pagePath: '/ro/problems', locale: 'ro' });

        tracker.trackEvent({ name: 'navigation_click', properties: { pagePath: '/ro/elsewhere' } });

        expect(seen.events[0].properties?.pagePath).toBe('/ro/elsewhere');
        expect(seen.events[0].properties?.locale).toBe('ro');
    });

    it('sends an event that has no properties of its own with the context alone', async () => {
        const { tracker, seen } = await readyTracker();
        setEventContext({ pageTemplate: '/leaderboard', isAuthenticated: false });

        tracker.trackEvent({ name: 'leaderboard_view' });

        expect(seen.events[0].properties).toEqual({
            pageTemplate: '/leaderboard',
            isAuthenticated: false,
        });
    });

    it('takes personal data out: fields by their name, email addresses out of any text', async () => {
        const { tracker, seen } = await readyTracker();

        tracker.trackEvent({
            name: 'error_occurred',
            properties: {
                email: 'ana.pop@example.com',
                firstName: 'Ana',
                errorMessage: 'Could not save ana.pop@example.com: timeout',
                nested: { note: 'write to ion+test@scoala.ro', count: 2 },
            },
        });

        const properties = seen.events[0].properties as Record<string, any>;
        expect(properties.email).toBeUndefined();
        expect(properties.firstName).toBeUndefined();
        expect(properties.errorMessage).toBe('Could not save [email]: timeout');
        expect(properties.nested).toEqual({ note: 'write to [email]', count: 2 });
        expect(JSON.stringify(properties)).not.toContain('@');
    });

    it('sends nothing without consent to analytics', async () => {
        const { tracker, seen } = await readyTracker(false);
        setEventContext({ userId: 'user-1', isAuthenticated: true });

        tracker.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        tracker.trackPageView({ path: '/ro', title: 'MLCompete' });

        expect(seen.events).toEqual([]);
        expect(seen.pageViews).toEqual([]);
    });

    it('says what kind of page a page view is for, and who sees it', async () => {
        const { tracker, seen } = await readyTracker();
        setEventContext({
            pageTemplate: '/problems/[id]',
            contentGroup: 'problems',
            isAuthenticated: true,
            userId: 'user-1',
        });

        tracker.trackPageView({ path: '/ro/problems/77', title: 'Problema', locale: 'ro' });

        expect(seen.pageViews).toEqual([
            {
                path: '/ro/problems/77',
                title: 'Problema',
                locale: 'ro',
                pageTemplate: '/problems/[id]',
                contentGroup: 'problems',
                isAuthenticated: true,
                userId: 'user-1',
            },
        ]);
    });

    it('remembers the signed-in user for the events that follow', async () => {
        const { tracker, seen } = await readyTracker();

        tracker.setUserProperties({ userId: 'user-1', signupMonth: '2026-11' });
        tracker.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });

        expect(seen.users.at(-1)).toEqual({ userId: 'user-1', signupMonth: '2026-11' });
        expect(seen.events[0].properties).toMatchObject({
            userId: 'user-1',
            isAuthenticated: true,
        });
    });

    it('forgets the user on sign-out, in the context and in every provider', async () => {
        const { tracker, seen } = await readyTracker();
        tracker.setUserProperties({ userId: 'user-1' });

        tracker.clearUserProperties();
        tracker.trackEvent({ name: 'problems_list_view' });

        expect(seen.cleared).toBe(1);
        expect(getEventContext()).toEqual({ isAuthenticated: false });
        expect(seen.events[0].properties).toEqual({ isAuthenticated: false });
        expect(tracker.getUserProperties()).toEqual({});
    });

    it('keeps what a page reports before the tools have loaded, and sends it once started', async () => {
        const tracker = new AnalyticsTracker();
        const { provider, seen } = recordingProvider();

        // A visit that starts on a problem: the page reports its view as it appears.
        setEventContext({ pageTemplate: '/problems/[id]', pagePath: '/ro/problems/77' });
        tracker.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        expect(seen.events).toEqual([]);

        await tracker.initialize(config);
        await tracker.addProvider(provider);
        tracker.setConsent({ analytics: true, marketing: false, functional: true });
        // The visitor has moved on by the time the tools are ready.
        setEventContext({ pageTemplate: '/leaderboard', pagePath: '/ro/leaderboard' });
        expect(tracker.isStarted()).toBe(false);
        tracker.start({ replayHeld: true });

        expect(tracker.isStarted()).toBe(true);
        expect(seen.events).toHaveLength(1);
        expect(seen.events[0].name).toBe('problem_view');
        // Filed under the page it happened on, not the one showing when it was sent.
        expect(seen.events[0].properties).toMatchObject({
            problemId: '77',
            pageTemplate: '/problems/[id]',
            pagePath: '/ro/problems/77',
        });

        tracker.trackEvent({ name: 'leaderboard_view' });
        expect(seen.events.map((event) => event.name)).toEqual([
            'problem_view',
            'leaderboard_view',
        ]);
    });

    it('sends nothing from before the visitor agreed to analytics', async () => {
        const { tracker, seen } = await loadedTracker(true);

        tracker.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        tracker.trackEvent({ name: 'scroll_depth', properties: { percentScrolled: 50 } });
        tracker.start({ replayHeld: false });
        expect(seen.events).toEqual([]);

        tracker.trackEvent({ name: 'hint_reveal', properties: { problemId: '77' } });
        expect(seen.events.map((event) => event.name)).toEqual(['hint_reveal']);
    });

    it('sends nothing held when the visitor has not agreed', async () => {
        const { tracker, seen } = await loadedTracker(false);

        tracker.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        tracker.start({ replayHeld: true });

        expect(seen.events).toEqual([]);
    });

    it('keeps only the latest events while it waits', async () => {
        const { tracker, seen } = await loadedTracker(true);

        for (let index = 1; index <= 60; index += 1) {
            tracker.trackEvent({ name: 'ui_click', properties: { elementId: `button_${index}` } });
        }
        tracker.start({ replayHeld: true });

        expect(seen.events).toHaveLength(50);
        expect(seen.events[0].properties?.elementId).toBe('button_11');
        expect(seen.events.at(-1)?.properties?.elementId).toBe('button_60');
    });

    it('takes personal data out of a held event as well', async () => {
        const { tracker, seen } = await loadedTracker(true);

        tracker.trackEvent({
            name: 'error_occurred',
            properties: { email: 'ana@example.com', errorMessage: 'for ana@example.com' },
        });
        tracker.start({ replayHeld: true });

        expect(seen.events[0].properties).toMatchObject({ errorMessage: 'for [email]' });
        expect(seen.events[0].properties?.email).toBeUndefined();
    });
});
