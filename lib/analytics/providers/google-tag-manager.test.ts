import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { APP_EVENT_PREFIX, GoogleTagManagerProvider } from './google-tag-manager';

/** A provider whose script "loads" at once, without touching the network. */
async function readyProvider(): Promise<GoogleTagManagerProvider> {
    const provider = new GoogleTagManagerProvider();
    vi.spyOn(
        provider as unknown as { loadScript: () => Promise<void> },
        'loadScript',
    ).mockResolvedValue();
    await provider.initialize({ containerId: 'GTM-TEST123', enabled: true });
    window.dataLayer = [];
    return provider;
}

const pushed = () => (window.dataLayer ?? []) as Array<Record<string, unknown>>;

describe('GoogleTagManagerProvider', () => {
    beforeEach(() => {
        window.dataLayer = [];
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.dataLayer = [];
        document.getElementById('google-tag-manager-noscript')?.remove();
    });

    it('pushes an event once, under the prefix, with its parameters and the account id', async () => {
        const provider = await readyProvider();

        provider.trackEvent({
            name: 'problem_view',
            properties: {
                problemId: '77',
                problemDifficulty: 'EASY',
                pageTemplate: '/problems/[id]',
                isAuthenticated: true,
                userId: 'user-1',
                timestamp: '2026-12-09T10:00:00.000Z',
            },
        });

        expect(pushed()).toEqual([
            { event_params: null },
            {
                event: 'app.problem_view',
                event_name: 'problem_view',
                event_params: {
                    problem_id: '77',
                    problem_difficulty: 'EASY',
                    page_template: '/problems/[id]',
                    is_authenticated: true,
                },
                user_id: 'user-1',
            },
        ]);
        expect(APP_EVENT_PREFIX).toBe('app.');
    });

    it('clears the parameters of the event before, which Tag Manager would otherwise keep', async () => {
        const provider = await readyProvider();

        provider.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        provider.trackEvent({ name: 'leaderboard_view', properties: { leaderboardType: 'users' } });

        const second = pushed().slice(2);
        expect(second[0]).toEqual({ event_params: null });
        expect(second[1].event_params).toEqual({ leaderboard_type: 'users' });
    });

    it('says nobody is signed in by leaving the account id undefined', async () => {
        const provider = await readyProvider();

        provider.trackEvent({ name: 'problems_list_view', properties: { isAuthenticated: false } });

        const event = pushed()[1];
        expect(event.user_id).toBeUndefined();
        expect('user_id' in event).toBe(true);
    });

    it('pushes a page view as an event of its own kind', async () => {
        const provider = await readyProvider();

        provider.trackPageView({
            path: '/ro/problems/77',
            title: 'Clasificarea stărilor | MLCompete',
            referrer: 'http://localhost:3000/ro/problems',
            locale: 'ro',
            pageTemplate: '/problems/[id]',
            contentGroup: 'problems',
            isAuthenticated: true,
            userId: 'user-1',
        });

        const event = pushed()[1];
        expect(event.event).toBe('app.page_view');
        expect(event.event_name).toBe('page_view');
        expect(event.user_id).toBe('user-1');
        expect(event.event_params).toMatchObject({
            page_path: '/ro/problems/77',
            page_title: 'Clasificarea stărilor | MLCompete',
            page_referrer: 'http://localhost:3000/ro/problems',
            language: 'ro',
            page_template: '/problems/[id]',
            content_group: 'problems',
            is_authenticated: true,
        });
    });

    it('keeps who is signed in for the container, and forgets it on sign-out', async () => {
        const provider = await readyProvider();

        provider.setUserProperties({
            userId: 'user-1',
            signupMonth: '2026-11',
            hasInstitution: true,
        });
        expect(pushed().at(-1)).toEqual({
            event: 'app.user',
            user_id: 'user-1',
            user_properties: { signup_month: '2026-11', has_institution: true },
        });

        provider.clearUser();
        expect(pushed().at(-1)).toEqual({
            event: 'app.user',
            user_id: undefined,
            user_properties: null,
        });
    });

    it('pushes nothing before it is ready', () => {
        const provider = new GoogleTagManagerProvider();

        provider.trackEvent({ name: 'problem_view', properties: { problemId: '77' } });
        provider.trackPageView({ path: '/ro', title: 'MLCompete' });
        provider.setUserProperties({ userId: 'user-1' });
        provider.clearUser();

        expect(pushed()).toEqual([]);
    });
});
