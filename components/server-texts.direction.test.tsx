import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import messages from '@/locales/ar.json';

const server = vi.hoisted(() => ({
    /** Sends a message to the open page, once the page listens. */
    push: (_message: { body: string }) => {},
    connectionError: null as string | null,
}));

vi.mock('next-auth/react', () => ({
    useSession: () => ({
        status: 'authenticated',
        data: { id: 'user-1', accessToken: 'token', user: {} },
    }),
}));
vi.mock('@/components/competition-data-provider', () => ({
    useCompetitionData: () => ({ authenticated: true, isProfileConfirmed: true }),
    useAccountIdentityPresentation: () => null,
}));
vi.mock('@/components/achievements/achievement-notification-provider', () => ({
    useAchievementNotifications: () => ({ pollForAchievements: () => {} }),
}));
vi.mock('@/components/comment-notification-provider', () => ({
    useCommentNotificationContext: () => ({ fetchUnread: () => {} }),
}));
vi.mock('@/components/providers/appearance-provider', () => ({
    useAppearance: () => ({
        uiTheme: 'onia-v2',
        colorMode: 'light',
        resolvedColorMode: 'light',
        syncStatus: 'idle',
        setInterfaceTheme: () => {},
        setColorMode: () => {},
    }),
}));
vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => ({
        user: { userId: 'user-1', username: 'ana', email: 'ana@example.test', avatar: '', bio: '' },
        isLoading: false,
        isAuthenticated: true,
        status: 'authenticated',
        profileStatus: 'ready',
        sessionId: 'user-1',
        refetch: async () => {},
    }),
}));
vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }) }));
vi.mock('next/font/google', () => ({
    Onest: () => ({ className: '', variable: '' }),
    Unbounded: () => ({ className: '', variable: '' }),
}));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProblem: () => {}, trackProfile: () => {} }),
}));
vi.mock('@/lib/realtime/subscribe', () => ({
    subscribeRealtime: (_channel: string, receive: typeof server.push) => {
        server.push = receive;
        return () => {};
    },
}));
vi.mock('@/lib/api', () => ({
    getNotifications: async () => [],
    createQuestion: async () => {
        throw new Error('You have asked too many questions today.');
    },
    fetchApi: async (_url: string, request?: RequestInit) =>
        request?.method === 'PUT'
            ? Response.json({ message: 'Your biography is too long.' }, { status: 400 })
            : Response.json([]),
}));
vi.mock('@/components/anti-cheat-connection-provider', () => ({
    useAntiCheatConnectionSafe: () => ({
        isRequired: true,
        isLoading: false,
        isConnected: false,
        isInterrupted: false,
        error: server.connectionError,
        refresh: () => {},
    }),
}));
vi.mock('@/components/anti-cheat/onboarding-gate', () => ({ OnboardingGate: () => null }));

import { AntiCheatConnectionGate } from '@/components/anti-cheat-connection-gate';
import { AskQuestionForm } from '@/components/ask-question-form';
import { LoadMoreButton } from '@/components/load-more-button';
import { NotificationsProvider } from '@/components/notifications-provider';
import { OwnDirection } from '@/components/own-direction';
import { SettingsView } from '@/components/settings-view';
import { SubmissionStatus } from '@/components/submission-status';
import { Toaster as SonnerToaster } from '@/components/ui/sonner';
import { Toaster as RadixToaster } from '@/components/ui/toaster';
import { toast } from '@/hooks/use-toast';

afterEach(cleanup);

// The server has no Arabic or Hebrew words: its errors are in English everywhere, and so are its
// notifications outside the Romanian site.
describe('what the server says in English on the Arabic site', () => {
    it.each([
        ['COMPETITION_RECAP', 'Your result is here. Well done!'],
        ['NEW_MODERATION', 'A question waits for you. Can you answer it?'],
    ])('runs from left to right as it arrives: %s', async (type, message) => {
        renderOnArabicPage(
            <NotificationsProvider>
                <SonnerToaster />
            </NotificationsProvider>,
        );
        const title = `${type}: 3 new.`;
        await act(async () => {
            const payload = { id: message.length, type, title, message };
            server.push({ body: JSON.stringify({ type: 'NOTIFICATION_NEW', payload }) });
        });
        await screen.findByText(message);
        expect(directionOf(title)).toBe('ltr');
        expect(directionOf(message)).toBe('ltr');
    });

    it('runs from left to right in a pop-up about what went wrong', async () => {
        const user = userEvent.setup();
        renderOnArabicPage(
            <>
                <AskQuestionForm problemId={3} />
                <SonnerToaster />
                <RadixToaster />
            </>,
        );
        await user.type(screen.getByRole('textbox'), 'Why?');
        await user.click(screen.getByRole('button', { name: messages.myQuestions.askQuestion }));
        await screen.findByText('You have asked too many questions today.');
        expect(directionOf('You have asked too many questions today.')).toBe('ltr');

        // The site's other pop-ups.
        act(() => {
            toast({ title: messages.common.error, description: 'You are already a member.' });
        });
        await screen.findByText('You are already a member.');
        expect(directionOf('You are already a member.')).toBe('ltr');
    });

    it('runs from left to right on the page itself', () => {
        renderOnArabicPage(
            <>
                <LoadMoreButton
                    onClick={() => {}}
                    isLoading={false}
                    disabled={false}
                    error="Failed to fetch problems: 503."
                />
                <SubmissionStatus
                    submission={undefined}
                    error="Your file has 3 columns, not 2."
                    onCloseAction={() => {}}
                />
            </>,
        );
        expect(directionOf('Failed to fetch problems: 503.')).toBe('ltr');
        expect(directionOf('Your file has 3 columns, not 2.')).toBe('ltr');
    });

    it('runs from left to right in front of a round that asks for the companion app', () => {
        server.connectionError = 'Failed to check connection status.';
        renderOnArabicPage(<AntiCheatConnectionGate>…</AntiCheatConnectionGate>);
        expect(directionOf('Failed to check connection status.')).toBe('ltr');
    });

    it('runs from left to right beside the Save button of the settings', async () => {
        const user = userEvent.setup();
        renderOnArabicPage(<SettingsView />);
        await user.type(screen.getByLabelText(messages.settings.bio), 'Ana');
        await user.click(screen.getByRole('button', { name: messages.settings.saveChanges }));
        await screen.findByText('Your biography is too long.');
        expect(directionOf('Your biography is too long.')).toBe('ltr');
    });

    it('leaves the words of the page as they are', () => {
        const { error, retry } = messages.common;
        renderOnArabicPage(
            <>
                <OwnDirection>{error}</OwnDirection>
                <OwnDirection>{retry}</OwnDirection>
            </>,
        );
        expect(directionOf(error)).toBe('rtl');
        expect(directionOf(retry)).toBe('rtl');
    });
});
