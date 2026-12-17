/**
 * The profile picture on the Settings page. Uploading one that is refused used to say so in
 * the box above the tabs, behind the picture's dialog, which stayed open: nothing seemed to
 * happen. Without a connection both picture dialogs showed the browser's own English text.
 */
import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import type { UserProfileSettingsResponse } from '@/lib/types';

const fetchApiMock = vi.hoisted(() => vi.fn());
const refetchUserMock = vi.hoisted(() => vi.fn());
let currentUser: UserProfileSettingsResponse;

vi.mock('@/lib/api', () => ({ fetchApi: fetchApiMock }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'platform-sans', variable: '--font-platform-sans' }),
    Unbounded: () => ({ className: 'platform-display', variable: '--font-platform-display' }),
}));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');
    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

vi.mock('@/components/providers/current-user-provider', () => ({
    useCurrentUser: () => ({
        user: currentUser,
        isLoading: false,
        isAuthenticated: true,
        status: 'authenticated',
        profileStatus: 'ready',
        sessionId: currentUser.userId,
        accessToken: null,
        error: null,
        refetch: refetchUserMock,
    }),
}));

vi.mock('@/components/providers/appearance-provider', () => ({
    useAppearance: () => ({
        uiTheme: 'onia-v2',
        colorMode: 'system',
        resolvedColorMode: 'light',
        syncStatus: 'idle',
        setInterfaceTheme: vi.fn(),
        setColorMode: vi.fn(),
    }),
}));

vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProfile: vi.fn() }),
}));

import { AvatarCropper } from '@/components/avatar-cropper';
import { SettingsView } from '@/components/settings-view';

const t = messages.settings;
const avatarUrl = 'https://files.example.test/avatar-1.png';

/** The test DOM loads no pictures and draws nothing; these stand in for the browser's. */
class LoadedImage {
    width = 400;
    height = 400;
    crossOrigin = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) {
        queueMicrotask(() => this.onload?.());
    }
}

/** What the server answers to `POST` and `DELETE /profile/avatar`. */
let pictureAnswer: () => Promise<Response>;

function openSettings() {
    currentUser = {
        userId: 'user-123',
        username: 'testuser',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        avatar: avatarUrl,
        location: 'Cluj',
        website: '',
        github: '',
        bio: 'Notes',
        countryCode: 'RO',
        institutionCountryCode: null,
        isPublic: true,
        searchEngineIndexing: true,
        visibleInLeaderboards: true,
        publicSubmissionHistory: false,
        emailPublic: false,
        namePublic: false,
        language: 'en',
        consentGeneralAnouncements: true,
        consentOlympiadAnouncements: true,
    };
    return render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <SettingsView />
        </NextIntlClientProvider>,
    );
}

/** Opens the picture's dialog with a new picture chosen in it. */
async function choosePicture(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: t.changeAvatar }));
    const dialog = await screen.findByRole('dialog');
    await user.upload(
        within(dialog).getByLabelText(t.selectAvatar),
        new File(['picture'], 'me.png', { type: 'image/png' }),
    );
    const confirm = within(dialog).getByRole('button', { name: messages.common.confirm });
    await waitFor(() => expect(confirm).toBeEnabled());
    return { dialog, confirm };
}

beforeEach(() => {
    refetchUserMock.mockReset().mockResolvedValue(undefined);
    pictureAnswer = async () => new Response(null, { status: 500 });
    vi.stubGlobal('Image', LoadedImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        clearRect: () => {},
        drawImage: () => {},
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/png;base64,AAAA',
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchApiMock.mockReset().mockImplementation(async (url: string) => {
        if (url.endsWith('/countries')) {
            return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith('/profile/avatar')) return pictureAnswer();
        return new Response(null, { status: 404 });
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
});

describe('SettingsView - a picture that cannot be uploaded', () => {
    it('says so in its dialog, next to the button that uploads it', async () => {
        const user = userEvent.setup();
        openSettings();
        const { dialog, confirm } = await choosePicture(user);

        await user.click(confirm);

        const refusal = await within(dialog).findByRole('alert');
        expect(refusal).toHaveTextContent(t.errorUploadingAvatar);
        expect(screen.getByRole('dialog')).toBe(dialog);
        expect(screen.getAllByText(t.errorUploadingAvatar)).toHaveLength(1);
        // The buttons stay together, and a message too long for their line goes above both. With
        // each on its own in the line, Cancel came to stand where Confirm had just been clicked.
        const buttons = confirm.parentElement;
        expect(buttons).toContainElement(
            within(dialog).getByRole('button', { name: messages.common.cancel }),
        );
        expect(refusal.nextElementSibling).toBe(buttons);
    });

    it('keeps its buttons in view, since the message makes the dialog longer', async () => {
        const user = userEvent.setup();
        openSettings();
        const { dialog, confirm } = await choosePicture(user);
        let messageThen: string | null | undefined;
        const scrollIntoView = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockImplementation(function (this: Element) {
                messageThen = this.querySelector('[role="alert"]')?.textContent;
            });

        await user.click(confirm);
        await within(dialog).findByRole('alert');

        expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
        const [end] = scrollIntoView.mock.contexts;
        expect(end).toContainElement(confirm);
        expect(end).toContainElement(
            within(dialog).getByRole('button', { name: messages.common.cancel }),
        );
        // Only once the message is there is it known how far that is.
        expect(messageThen).toBe(t.errorUploadingAvatar);
    });

    it("says so in the reader's language when there is no connection", async () => {
        const user = userEvent.setup();
        pictureAnswer = () => Promise.reject(new TypeError('Failed to fetch'));
        openSettings();
        const { dialog, confirm } = await choosePicture(user);

        await user.click(confirm);

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(t.errorUploadingAvatar);
        expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
    });

    it('takes the message away when another picture is chosen', async () => {
        const user = userEvent.setup();
        openSettings();
        const { dialog, confirm } = await choosePicture(user);
        await user.click(confirm);
        await within(dialog).findByRole('alert');

        await user.upload(
            within(dialog).getByLabelText(t.selectAvatar),
            new File(['another'], 'other.png', { type: 'image/png' }),
        );

        expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('closes, and shows nothing, once the picture is taken after all', async () => {
        const user = userEvent.setup();
        openSettings();
        const { dialog, confirm } = await choosePicture(user);
        await user.click(confirm);
        await within(dialog).findByRole('alert');

        let answer = () => {};
        pictureAnswer = () =>
            new Promise((resolve) => {
                answer = () =>
                    resolve(
                        new Response(
                            JSON.stringify({ avatar: 'https://files.example.test/avatar-2.png' }),
                            { status: 200 },
                        ),
                    );
            });
        await user.click(confirm);
        // While it tries again, the last refusal is no longer the news.
        expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
        answer();

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(refetchUserMock).toHaveBeenCalled();
        expect(screen.queryByText(t.errorUploadingAvatar)).not.toBeInTheDocument();
    });

    it('says nothing while the dialog closes after a picture that was taken', async () => {
        const user = userEvent.setup();
        // By itself: a browser still shows the dialog while it fades out, the test DOM does not.
        const onConfirm = vi.fn().mockResolvedValue(true);
        render(
            <AvatarCropper initialImageUrl={avatarUrl} onCancel={vi.fn()} onConfirm={onConfirm} />,
        );
        const confirm = screen.getByRole('button', { name: 'Confirm' });
        await waitFor(() => expect(confirm).toBeEnabled());

        await user.click(confirm);

        expect(onConfirm).toHaveBeenCalledExactlyOnceWith('data:image/png;base64,AAAA');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('is not left over for the next time the dialog is opened', async () => {
        const user = userEvent.setup();
        openSettings();
        const { dialog, confirm } = await choosePicture(user);
        await user.click(confirm);
        await within(dialog).findByRole('alert');

        await user.click(within(dialog).getByRole('button', { name: messages.common.cancel }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        await user.click(screen.getByRole('button', { name: t.changeAvatar }));

        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(screen.queryByText(t.errorUploadingAvatar)).not.toBeInTheDocument();
    });
});

describe('SettingsView - a picture that cannot be removed', () => {
    it("says so in the reader's language when there is no connection", async () => {
        const user = userEvent.setup();
        pictureAnswer = () => Promise.reject(new TypeError('Failed to fetch'));
        openSettings();
        await user.click(screen.getByRole('button', { name: t.removeAvatar }));
        const dialog = await screen.findByRole('alertdialog');

        await user.click(within(dialog).getByRole('button', { name: t.removeAvatarConfirm }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(t.errorRemovingAvatar);
        expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
    });
});
