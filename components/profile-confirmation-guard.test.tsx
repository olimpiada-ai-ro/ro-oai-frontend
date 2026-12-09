import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetchApi: vi.fn(),
    router: { replace: vi.fn() },
    route: { pathname: '/ro/profile/confirm', search: '' },
    session: {
        current: {
            data: null as null | { id: string },
            status: 'unauthenticated' as 'loading' | 'authenticated' | 'unauthenticated',
        },
    },
}));

vi.mock('next-auth/react', () => ({ useSession: () => mocks.session.current }));
vi.mock('next/navigation', () => ({
    usePathname: () => mocks.route.pathname,
    useSearchParams: () => new URLSearchParams(mocks.route.search),
    useRouter: () => mocks.router,
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }));

import { ProfileConfirmationGuard } from '@/components/profile-confirmation-guard';
import { CurrentUserProvider } from '@/components/providers/current-user-provider';

function tree(confirmedAccountId: string | null = null) {
    return (
        <CurrentUserProvider>
            <ProfileConfirmationGuard confirmedAccountId={confirmedAccountId}>
                <button>Submit solution</button>
            </ProfileConfirmationGuard>
        </CurrentUserProvider>
    );
}

function profile(username: string | null) {
    return new Response(JSON.stringify({ userId: 'account-a', username }), { status: 200 });
}

describe('profile confirmation across client navigation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.fetchApi.mockReset();
        mocks.route.pathname = '/ro/profile/confirm';
        mocks.route.search = '';
        mocks.session.current = { data: { id: 'account-a' }, status: 'authenticated' };
    });

    afterEach(cleanup);

    it('blocks leaving confirmation without remounting the shared layout', async () => {
        mocks.fetchApi.mockResolvedValue(profile(null));
        const view = render(tree());
        await act(async () => {});
        expect(screen.getByText('Submit solution')).toBeTruthy();

        mocks.route.pathname = '/ro/problems/374';
        mocks.route.search = 'tab=submissions';
        view.rerender(tree());

        expect(screen.queryByText('Submit solution')).toBeNull();
        await waitFor(() =>
            expect(mocks.router.replace).toHaveBeenCalledWith(
                '/ro/profile/confirm?callbackUrl=%2Fro%2Fproblems%2F374%3Ftab%3Dsubmissions',
            ),
        );

        // A second navigation, or browser back, must not reveal the next page either.
        mocks.route.pathname = '/en/competitions/10';
        mocks.route.search = '';
        view.rerender(tree());
        expect(screen.queryByText('Submit solution')).toBeNull();
        await waitFor(() =>
            expect(mocks.router.replace).toHaveBeenLastCalledWith(
                '/en/profile/confirm?callbackUrl=%2Fen%2Fcompetitions%2F10',
            ),
        );
    });

    it('blocks page content while the profile is unknown, then allows a confirmed account', async () => {
        mocks.route.pathname = '/ro/problems/374';
        let resolve!: (response: Response) => void;
        mocks.fetchApi.mockReturnValue(new Promise<Response>((done) => (resolve = done)));
        render(tree());

        expect(screen.queryByText('Submit solution')).toBeNull();
        expect(mocks.router.replace).not.toHaveBeenCalled();

        await act(async () => resolve(profile('ana')));
        expect(screen.getByText('Submit solution')).toBeTruthy();
        expect(mocks.router.replace).not.toHaveBeenCalled();
    });

    it.each([null, '', '   '])('requires confirmation for username %j', async (username) => {
        mocks.route.pathname = '/en/problems/374';
        mocks.fetchApi.mockResolvedValue(profile(username));
        render(tree());

        expect(screen.queryByText('Submit solution')).toBeNull();
        await waitFor(() => expect(mocks.router.replace).toHaveBeenCalled());
    });

    it('keeps content blocked on API errors and permits retry', async () => {
        mocks.route.pathname = '/ro/problems/374';
        mocks.fetchApi.mockResolvedValueOnce(new Response(null, { status: 503 }));
        render(tree());

        await screen.findByRole('alert');
        expect(screen.queryByText('Submit solution')).toBeNull();
        expect(mocks.router.replace).not.toHaveBeenCalled();

        mocks.fetchApi.mockResolvedValueOnce(profile(null));
        fireEvent.click(screen.getByRole('button', { name: 'tryAgain' }));
        await waitFor(() => expect(mocks.router.replace).toHaveBeenCalled());
        expect(screen.queryByText('Submit solution')).toBeNull();
    });

    it('preserves confirmed server-rendered content while loading the same account', () => {
        mocks.route.pathname = '/ro/problems/374';
        expect(renderToString(tree('account-a'))).toContain('Submit solution');
    });

    it('does not trust server confirmation after switching accounts', async () => {
        mocks.route.pathname = '/ro/problems/374';
        mocks.fetchApi.mockResolvedValueOnce(profile('ana'));
        const view = render(tree('account-a'));
        await screen.findByText('Submit solution');

        mocks.session.current = { data: { id: 'account-b' }, status: 'authenticated' };
        mocks.fetchApi.mockReturnValue(new Promise(() => {}));
        view.rerender(tree('account-a'));

        expect(screen.queryByText('Submit solution')).toBeNull();
    });

    it('does not treat a failed profile request as server confirmation', async () => {
        mocks.route.pathname = '/ro/problems/374';
        mocks.fetchApi.mockResolvedValue(new Response(null, { status: 503 }));
        render(tree('account-a'));

        await screen.findByRole('alert');
        expect(screen.queryByText('Submit solution')).toBeNull();
    });

    it.each(['/ro/login', '/ro/logout', '/ro/profile/confirm', '/ro/error'])(
        'keeps %s reachable even when profile loading fails',
        async (pathname) => {
            mocks.route.pathname = pathname;
            mocks.fetchApi.mockResolvedValue(new Response(null, { status: 503 }));
            render(tree());
            await act(async () => {});

            expect(screen.getByText('Submit solution')).toBeTruthy();
            expect(mocks.router.replace).not.toHaveBeenCalled();
        },
    );

    it('keeps anonymous public content server-rendered without fetching a profile', () => {
        mocks.route.pathname = '/ro/problems/374';
        mocks.session.current = { data: null, status: 'unauthenticated' };

        expect(renderToString(tree())).toContain('Submit solution');
        expect(mocks.fetchApi).not.toHaveBeenCalled();
    });

    it('checks a sign-in that occurs while the shared layout is already mounted', async () => {
        mocks.route.pathname = '/ro/problems/374';
        mocks.session.current = { data: null, status: 'unauthenticated' };
        const view = render(tree());
        expect(screen.getByText('Submit solution')).toBeTruthy();

        mocks.session.current = { data: { id: 'account-a' }, status: 'authenticated' };
        mocks.fetchApi.mockResolvedValue(profile(null));
        view.rerender(tree());

        expect(screen.queryByText('Submit solution')).toBeNull();
        await waitFor(() => expect(mocks.router.replace).toHaveBeenCalled());
    });
});
