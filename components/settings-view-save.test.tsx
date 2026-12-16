/**
 * Saving the Settings form: it sends what the person changed, and nothing else.
 *
 * The form keeps the values the page was opened with. It used to send them all back, which
 * undid whatever had changed elsewhere since: whoever had unsubscribed from the emails got
 * them again, and a country corrected by an administrator was the old one again. The draft
 * of unsaved changes held the whole form too, and brought its old values back on a reload.
 *
 * Nor does a save lose what is typed while it runs, take the username away, or keep to
 * itself that it failed.
 */
import '@testing-library/jest-dom/vitest';

import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import type { Country, UserProfileSettingsResponse } from '@/lib/types';

const fetchApiMock = vi.hoisted(() => vi.fn());
const refetchUserMock = vi.hoisted(() => vi.fn());
const trackProfileMock = vi.hoisted(() => vi.fn());
/** What the server has. Something other than this page may change it at any moment. */
let stored: UserProfileSettingsResponse;
/** What the page got when it was opened. */
let currentUser: UserProfileSettingsResponse;
/** The body of every save, in order. */
let sent: Record<string, unknown>[];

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
    useGTMTracker: () => ({ trackProfile: trackProfileMock }),
}));

import { SettingsView } from '@/components/settings-view';

const t = messages.settings;
const draftKey = 'mlcompete:settings-draft:user-123';

const countries: Country[] = [
    { code: 'MD', name: 'Moldova', flagEmoji: '🇲🇩' },
    { code: 'RO', name: 'Romania', nameRo: 'România', flagEmoji: '🇷🇴' },
];

function settingsUser(
    overrides: Partial<UserProfileSettingsResponse> = {},
): UserProfileSettingsResponse {
    return {
        userId: 'user-123',
        username: 'testuser',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        avatar: 'https://files.example.test/avatar-1.png',
        location: 'Cluj',
        website: 'https://example.ro',
        github: 'testuser',
        bio: 'Notes',
        countryCode: 'MD',
        institutionCountryCode: null,
        isPublic: true,
        searchEngineIndexing: true,
        visibleInLeaderboards: true,
        publicSubmissionHistory: false,
        emailPublic: true,
        namePublic: false,
        language: 'en',
        consentGeneralAnouncements: true,
        consentOlympiadAnouncements: true,
        ...overrides,
    };
}

/** Like `UserProfileService.updateSettings`: null or missing leaves a field, a blank text clears it. */
function save(body: Record<string, unknown>) {
    sent.push(body);
    for (const [field, value] of Object.entries(body)) {
        if (value === null) continue;
        Object.assign(stored, {
            [field]: typeof value === 'string' ? value.trim() || null : value,
        });
    }
    return { ...stored };
}

const settingsPage = () => (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <SettingsView />
    </NextIntlClientProvider>
);

/** The settings page as it is right after it was opened or reloaded. */
function openSettings(profile: UserProfileSettingsResponse = stored) {
    currentUser = { ...profile };
    return render(settingsPage());
}

const saveButton = () => screen.getByRole('button', { name: t.saveChanges });
const switchNamed = (name: string) => screen.getByRole('switch', { name });

async function saveAndWait(button: string = t.saveChanges) {
    const user = userEvent.setup();
    const saves = sent.length;
    await user.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(sent).toHaveLength(saves + 1));
    expect(await screen.findByRole('status')).toHaveTextContent(messages.common.success);
    return sent[saves];
}

/** Holds back the answer to every save, until the function it returns lets it go. */
function holdAnswer() {
    const respond = fetchApiMock.getMockImplementation()!;
    let release = () => {};
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    fetchApiMock.mockImplementation(async (url: string, init?: RequestInit) => {
        const response = await respond(url, init);
        if (init?.method === 'PUT') await released;
        return response;
    });
    return release;
}

/**
 * Presses Save, and leaves the focus where Chrome does: on the page, since the button is
 * disabled while it saves. The DOM here cannot blur a disabled button, hence the detour.
 */
async function pressSave(user: ReturnType<typeof userEvent.setup>) {
    await user.click(saveButton());
    const field = screen.getByLabelText(t.bio);
    act(() => {
        field.focus();
        field.blur();
    });
    expect(document.body).toHaveFocus();
}

/** After a save that was answered the page asks for the profile again. */
async function savedAndAnswered() {
    await waitFor(() => expect(refetchUserMock).toHaveBeenCalled());
}

/** Waits until the page has dealt with the answer to a save, whatever the answer was. */
async function noLongerSaving() {
    const saving = { name: messages.common.saving, hidden: true };
    await waitFor(() => expect(screen.queryByRole('button', saving)).not.toBeInTheDocument());
}

async function findCountrySelector(expectedText: string) {
    const selector = await screen.findByRole('combobox', { name: t.country });
    await waitFor(() => expect(selector).toHaveTextContent(expectedText));
    return selector;
}

beforeEach(() => {
    window.sessionStorage.clear();
    sent = [];
    stored = settingsUser();
    trackProfileMock.mockReset();
    refetchUserMock.mockReset().mockResolvedValue(undefined);
    fetchApiMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/countries')) {
            return { ok: true, status: 200, json: async () => countries };
        }
        if (url.endsWith('/profile/settings') && init?.method === 'PUT') {
            const saved = save(JSON.parse(String(init.body)));
            return { ok: true, status: 200, json: async () => saved };
        }
        // The sections of the Privacy tab that save on their own.
        return { ok: false, status: 404, json: async () => ({}) };
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.scrollTo(0, 0);
    window.sessionStorage.clear();
});

describe('SettingsView - what a save sends', () => {
    it('opens the Discord card from the bot without saving the code in settings', async () => {
        const user = userEvent.setup();
        const original = window.location.href;
        const respond = fetchApiMock.getMockImplementation()!;
        const code = 'example-code-123456789';
        fetchApiMock.mockImplementation(async (url: string, init?: RequestInit) => {
            if (!url.endsWith('/api/discord/link')) return respond(url, init);
            return init?.method === 'POST'
                ? Response.json({ code, expiresAt: new Date(Date.now() + 300_000).toISOString() })
                : Response.json({ linked: false });
        });
        try {
            window.history.replaceState(null, '', '/en/settings#discord');
            openSettings();
            await user.click(await screen.findByRole('button', { name: t.discord.create }));
            expect(screen.getByRole('tab', { name: t.privacy })).toHaveAttribute(
                'aria-selected',
                'true',
            );
            expect(await screen.findByText(code)).toBeVisible();
            expect(sent).toEqual([]);
            expect(window.sessionStorage.getItem(draftKey)).toBeNull();
            expect(window.location.href).not.toContain(code);
            expect(trackProfileMock).not.toHaveBeenCalled();
        } finally {
            window.history.replaceState(null, '', original);
        }
    });

    it('leaves alone what changed elsewhere since the page was opened', async () => {
        const user = userEvent.setup();
        openSettings();
        await findCountrySelector('Moldova');

        // Meanwhile: the unsubscribe link of an email, an administrator who corrects the
        // country, and the site opened in Romanian in another tab.
        Object.assign(stored, {
            consentGeneralAnouncements: false,
            consentOlympiadAnouncements: false,
            countryCode: 'RO',
            language: 'ro',
        });

        await user.type(screen.getByLabelText(t.bio), ' on contests');

        expect(await saveAndWait()).toEqual({ bio: 'Notes on contests' });
        expect(stored).toMatchObject({
            bio: 'Notes on contests',
            consentGeneralAnouncements: false,
            consentOlympiadAnouncements: false,
            countryCode: 'RO',
            language: 'ro',
        });

        // The form goes on from the server's answer, so it shows what changed elsewhere.
        await findCountrySelector('Romania');
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        expect(switchNamed(t.consentGeneralAnouncements)).not.toBeChecked();
        expect(switchNamed(t.consentOlympiadAnouncements)).not.toBeChecked();
    });

    it.each(['username', 'firstName', 'lastName', 'location', 'website', 'github', 'bio'] as const)(
        'sends %s alone when that is what was typed in',
        async (field) => {
            const user = userEvent.setup();
            openSettings();

            await user.type(screen.getByLabelText(t[field]), 'x');

            expect(await saveAndWait()).toEqual({ [field]: `${settingsUser()[field]}x` });
        },
    );

    it.each([
        ['isPublic', t.publicProfile],
        ['searchEngineIndexing', t.searchEngineIndexing],
        ['visibleInLeaderboards', t.showInLeaderboard],
        ['publicSubmissionHistory', t.shareSubmissionHistory],
        ['namePublic', t.publicName],
        ['consentGeneralAnouncements', t.consentGeneralAnouncements],
        ['consentOlympiadAnouncements', t.consentOlympiadAnouncements],
    ] as const)('sends %s alone when that switch was flipped', async (field, label) => {
        const user = userEvent.setup();
        openSettings();
        await user.click(screen.getByRole('tab', { name: t.privacy }));

        await user.click(switchNamed(label));

        expect(await saveAndWait(t.updatePrivacySettings)).toEqual({
            [field]: !settingsUser()[field],
        });
    });

    it('sends the country alone when another one was chosen', async () => {
        const user = userEvent.setup();
        openSettings();

        await user.click(await findCountrySelector('Moldova'));
        await user.click(await screen.findByRole('option', { name: 'Romania' }));

        expect(await saveAndWait()).toEqual({ countryCode: 'RO' });
    });

    it('sends an emptied text as blank, which clears it', async () => {
        const user = userEvent.setup();
        openSettings();

        await user.clear(screen.getByLabelText(t.website));

        expect(await saveAndWait()).toEqual({ website: '' });
        expect(stored.website).toBeNull();
    });

    it('has nothing to save once every field is back as it was', async () => {
        const user = userEvent.setup();
        // An empty text comes as null from the server.
        Object.assign(stored, { location: null });
        openSettings();
        const location = screen.getByLabelText(t.location);
        const bio = screen.getByLabelText(t.bio);

        await user.type(location, 'x');
        await user.type(bio, 'x');
        expect(saveButton()).toBeEnabled();

        await user.type(location, '{Backspace}');
        expect(location).toHaveValue('');
        expect(saveButton()).toBeEnabled();

        await user.type(bio, '{Backspace}');
        expect(saveButton()).toBeDisabled();
        expect(window.sessionStorage.getItem(draftKey)).toBeNull();
    });

    it("compares the next save with the server's answer to the last one", async () => {
        const user = userEvent.setup();
        openSettings();

        // The server trims a text, so its answer is not what was typed.
        await user.type(screen.getByLabelText(t.bio), ' on contests ');
        expect(await saveAndWait()).toEqual({ bio: 'Notes on contests ' });
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes on contests');

        stored.bio = 'Written in another tab';
        await user.type(screen.getByLabelText(t.location), '-Napoca');

        expect(await saveAndWait()).toEqual({ location: 'Cluj-Napoca' });
        expect(screen.getByLabelText(t.bio)).toHaveValue('Written in another tab');
    });

    it('tells analytics which settings changed, the country by its own name', async () => {
        const user = userEvent.setup();
        openSettings();
        await findCountrySelector('Moldova');

        await user.click(screen.getByRole('button', { name: t.clearCountry }));
        await user.type(screen.getByLabelText(t.bio), 'x');
        await saveAndWait();

        expect(trackProfileMock).toHaveBeenCalledExactlyOnceWith('settings_update', {
            changedFields: 'bio,country',
            changedFieldCount: 2,
        });
    });
});

describe('SettingsView - what is edited while a save runs', () => {
    /** Saves a biography whose answer is still to come. */
    async function saveUnanswered() {
        const user = userEvent.setup();
        const release = holdAnswer();
        const page = openSettings();
        await findCountrySelector('Moldova');
        await user.type(screen.getByLabelText(t.bio), ' on contests');
        await user.click(saveButton());
        await waitFor(() => expect(sent).toEqual([{ bio: 'Notes on contests' }]));
        const answer = async () => {
            release();
            await savedAndAnswered();
        };
        return { user, answer, page };
    }

    it('stays, as a change that is still to be saved', async () => {
        const { user, answer } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await answer();

        await waitFor(() => expect(saveButton()).toBeEnabled());
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes on contests');
        expect(screen.getByLabelText(t.location)).toHaveValue('Cluj-Napoca');
        expect(await saveAndWait()).toEqual({ location: 'Cluj-Napoca' });
    });

    it('stays in the field that is being saved too', async () => {
        const { user, answer } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.bio), ' and maths');
        await answer();

        await waitFor(() => expect(saveButton()).toBeEnabled());
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes on contests and maths');
        expect(await saveAndWait()).toEqual({ bio: 'Notes on contests and maths' });
    });

    it('stays when it puts a field back as it was before the save', async () => {
        const { user, answer } = await saveUnanswered();
        await user.clear(screen.getByLabelText(t.bio));
        await user.type(screen.getByLabelText(t.bio), 'Notes');
        await answer();

        await waitFor(() => expect(saveButton()).toBeEnabled());
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes');
        expect(await saveAndWait()).toEqual({ bio: 'Notes' });
    });

    it('is kept for later too when it puts a field back, and the page is left', async () => {
        const { user, answer, page } = await saveUnanswered();
        await user.clear(screen.getByLabelText(t.bio));
        await user.type(screen.getByLabelText(t.bio), 'Notes');
        page.unmount();
        await answer();
        expect(stored.bio).toBe('Notes on contests');

        openSettings();

        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes');
        expect(await saveAndWait()).toEqual({ bio: 'Notes' });
    });

    it('is kept for later when the page was left before the answer', async () => {
        const { user, answer, page } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        page.unmount();
        await answer();

        openSettings();

        expect(screen.getByLabelText(t.location)).toHaveValue('Cluj-Napoca');
        expect(await saveAndWait()).toEqual({ location: 'Cluj-Napoca' });
    });

    it('leaves alone what was edited on the page opened since', async () => {
        const before = { ...stored };
        const { user, answer, page } = await saveUnanswered();
        page.unmount();
        // Back on the page before the answer: the profile in memory is still the old one.
        const again = openSettings(before);
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await answer();
        again.unmount();

        openSettings();

        expect(screen.getByLabelText(t.location)).toHaveValue('Cluj-Napoca');
        expect(await saveAndWait()).toEqual({ location: 'Cluj-Napoca' });
    });

    it('leaves nothing behind of what the server keeps in its own form', async () => {
        const user = userEvent.setup();
        const release = holdAnswer();
        const page = openSettings();
        // The server trims both; the draft keeps a biography as the server would, a city as typed.
        await user.type(screen.getByLabelText(t.bio), ' on contests ');
        await user.type(screen.getByLabelText(t.location), '-Napoca ');
        await user.click(saveButton());
        page.unmount();
        release();
        await savedAndAnswered();

        Object.assign(stored, { bio: 'Written elsewhere', location: 'Iași' });
        openSettings();

        expect(screen.getByLabelText(t.bio)).toHaveValue('Written elsewhere');
        expect(screen.getByLabelText(t.location)).toHaveValue('Iași');
        expect(saveButton()).toBeDisabled();
    });

    it('stays away once it was discarded on the page opened since', async () => {
        const before = { ...stored };
        const { user, answer, page } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        page.unmount();
        openSettings(before);
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(await screen.findByRole('button', { name: t.discardChanges }));
        await answer();

        expect(window.sessionStorage.getItem(draftKey)).toBeNull();
    });

    it('gives way to what was saved once it was discarded', async () => {
        const { user, answer } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(await screen.findByRole('button', { name: t.discardChanges }));
        await answer();

        await user.click(screen.getByRole('tab', { name: t.profile }));
        expect(await screen.findByLabelText(t.bio)).toHaveValue('Notes on contests');
        expect(screen.getByLabelText(t.location)).toHaveValue('Cluj');
        expect(window.sessionStorage.getItem(draftKey)).toBeNull();
    });
});

describe('SettingsView - a username that cannot be saved', () => {
    const required = messages.onboarding.profileSetup.validation.required.replace(
        '{field}',
        t.username,
    );

    /** The server as it is when the username "taken" belongs to somebody else. */
    function takeUsername() {
        const respond = fetchApiMock.getMockImplementation()!;
        fetchApiMock.mockImplementation(async (url: string, init?: RequestInit) => {
            if (init?.method !== 'PUT' || !String(init.body).includes('"taken"')) {
                return respond(url, init);
            }
            // Like `ProfileController.updateOwnSettings`: a conflict without a body.
            return new Response(null, { status: 409 });
        });
    }

    /** The message at the username, which has the focus so that both are in view. */
    async function expectRefusal(message: string) {
        const username = screen.getByLabelText(t.username);
        await waitFor(() => expect(username).toHaveAccessibleDescription(message));
        expect(screen.getByRole('alert')).toHaveTextContent(message);
        expect(username).toBeInvalid();
        expect(username).toHaveFocus();
    }

    it.each([
        ['an empty one', ''],
        ['spaces', '   '],
    ])('asks for one instead of saving %s', async (_, left) => {
        const user = userEvent.setup();
        openSettings();
        const username = screen.getByLabelText(t.username);
        await user.type(screen.getByLabelText(t.bio), 'x');
        await user.clear(username);
        if (left) await user.type(username, left);

        await user.click(saveButton());

        await expectRefusal(required);
        expect(sent).toEqual([]);

        await user.clear(username);
        await user.type(username, 'ana');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(username).toBeValid();
        expect(await saveAndWait()).toEqual({ username: 'ana', bio: 'Notesx' });
    });

    it('says at the field what a username may hold', async () => {
        const user = userEvent.setup();
        openSettings();
        const username = screen.getByLabelText(t.username);
        await user.clear(username);
        await user.type(username, 'Ana!');

        await user.click(saveButton());

        await expectRefusal(t.usernameInvalid.replace('{suggestion}', 'ana'));
        expect(sent).toEqual([]);
    });

    it('says that it is taken, and keeps everything that was typed', async () => {
        const user = userEvent.setup();
        takeUsername();
        openSettings();
        const username = screen.getByLabelText(t.username);
        await user.type(screen.getByLabelText(t.bio), 'x');
        await user.clear(username);
        await user.type(username, 'taken');

        await user.click(saveButton());

        await expectRefusal(messages.profileConfirmation.taken);
        expect(username).toHaveValue('taken');

        // The message is the username's: another field does not take it away.
        await user.type(screen.getByLabelText(t.location), 'x');
        await user.type(screen.getByLabelText(t.location), '{Backspace}');
        expect(screen.getByRole('alert')).toHaveTextContent(messages.profileConfirmation.taken);

        await user.clear(username);
        await user.type(username, 'ana');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(await saveAndWait()).toEqual({ username: 'ana', bio: 'Notesx' });
    });

    it('takes its message with it when it is discarded', async () => {
        const user = userEvent.setup();
        openSettings();
        await user.clear(screen.getByLabelText(t.username));
        await user.click(saveButton());
        await expectRefusal(required);

        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(await screen.findByRole('button', { name: t.discardChanges }));
        await user.click(screen.getByRole('tab', { name: t.profile }));

        expect(await screen.findByLabelText(t.username)).toHaveValue('testuser');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    /** Saves a taken username whose answer is still to come. */
    async function saveTakenUnanswered() {
        const user = userEvent.setup();
        takeUsername();
        const release = holdAnswer();
        openSettings();
        await findCountrySelector('Moldova');
        const username = screen.getByLabelText(t.username);
        await user.clear(username);
        await user.type(username, 'taken');
        await pressSave(user);
        const answer = async () => {
            release();
            await noLongerSaving();
        };
        return { user, username, answer };
    }

    it('gets the focus from where the browser left it when the button was disabled', async () => {
        const { answer } = await saveTakenUnanswered();

        await answer();

        await expectRefusal(messages.profileConfirmation.taken);
    });

    it('does not take somebody back who has scrolled on', async () => {
        const { username, answer } = await saveTakenUnanswered();
        window.scrollTo(0, 500);

        await answer();

        expect(username).toBeInvalid();
        expect(username).not.toHaveFocus();
    });

    it('does not take the focus from what is typed while the answer is on its way', async () => {
        const { user, username, answer } = await saveTakenUnanswered();
        const location = screen.getByLabelText(t.location);
        await user.type(location, '-Nap');

        await answer();
        await user.keyboard('oca');

        expect(location).toHaveValue('Cluj-Napoca');
        expect(username).toHaveValue('taken');
        expect(username).toHaveAccessibleDescription(messages.profileConfirmation.taken);
    });

    it('does not take the focus from the field somebody pressed Enter in and types on in', async () => {
        const user = userEvent.setup();
        takeUsername();
        const release = holdAnswer();
        openSettings();
        const username = screen.getByLabelText(t.username);
        const location = screen.getByLabelText(t.location);
        await user.clear(username);
        await user.type(username, 'taken');
        await user.type(location, '{Enter}');
        expect(screen.getByRole('button', { name: messages.common.saving })).toBeDisabled();
        await user.type(location, '-Nap');

        release();
        await noLongerSaving();
        await user.keyboard('oca');

        expect(location).toHaveValue('Cluj-Napoca');
        expect(username).toHaveValue('taken');
    });

    it('does not take the focus from a field somebody has just gone to', async () => {
        const { user, username, answer } = await saveTakenUnanswered();
        const location = screen.getByLabelText(t.location);
        await user.click(location);

        await answer();

        expect(location).toHaveFocus();
        expect(username).toBeInvalid();
    });

    it('does not interrupt a search for a country', async () => {
        const { user, username, answer } = await saveTakenUnanswered();
        await user.click(screen.getByRole('combobox', { name: t.country }));
        await user.type(await screen.findByPlaceholderText(t.searchCountries), 'Rom');

        await answer();
        await user.keyboard('a');

        expect(screen.getByPlaceholderText(t.searchCountries)).toHaveValue('Roma');
        expect(username).toHaveValue('taken');
        expect(username).toBeInvalid();
    });

    it('does not call another name taken that was typed meanwhile, only not saved', async () => {
        const { user, username, answer } = await saveTakenUnanswered();
        await user.clear(username);
        await user.type(username, 'ana');

        await answer();

        expect(username).toHaveValue('ana');
        expect(username).toBeValid();
        expect(screen.getByRole('alert')).toHaveTextContent(t.errorSavingSettings);
    });

    it('does not call the own name taken that was put back meanwhile', async () => {
        const { user, username, answer } = await saveTakenUnanswered();
        await user.clear(username);
        await user.type(username, 'testuser');

        await answer();

        expect(username).toHaveValue('testuser');
        expect(username).toBeValid();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('does not call the own name taken after the other one was discarded', async () => {
        const { user, answer } = await saveTakenUnanswered();
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(await screen.findByRole('button', { name: t.discardChanges }));

        await answer();

        await user.click(screen.getByRole('tab', { name: t.profile }));
        const username = await screen.findByLabelText(t.username);
        expect(username).toHaveValue('testuser');
        expect(username).toBeValid();
    });

    it('takes the message away when the same name can be saved after all', async () => {
        const user = userEvent.setup();
        const respond = fetchApiMock.getMockImplementation()!;
        takeUsername();
        openSettings();
        const username = screen.getByLabelText(t.username);
        await user.clear(username);
        await user.type(username, 'taken');
        await user.click(saveButton());
        await expectRefusal(messages.profileConfirmation.taken);

        // The other account has chosen another name since.
        fetchApiMock.mockImplementation(respond);

        expect(await saveAndWait()).toEqual({ username: 'taken' });
        expect(username).toBeValid();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says so when a conflict comes from the Privacy tab, where no username is', async () => {
        const user = userEvent.setup();
        openSettings();
        fetchApiMock.mockImplementation(async (url: string, init?: RequestInit) =>
            init?.method === 'PUT'
                ? new Response(null, { status: 409 })
                : new Response(null, { status: 404 }),
        );
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(switchNamed(t.publicName));

        await user.click(screen.getByRole('button', { name: t.updatePrivacySettings }));

        expect(await screen.findByText(t.errorSavingSettings)).toBeInTheDocument();
    });

    it.each([
        ['the server fails', 'username', 500],
        ['the conflict is not about the username', 'bio', 409],
    ] as const)('does not blame the username when %s', async (_, field, status) => {
        const user = userEvent.setup();
        openSettings();
        fetchApiMock.mockImplementation(async () => new Response(null, { status }));
        await user.type(screen.getByLabelText(t[field]), 'x');

        await user.click(saveButton());

        expect(await screen.findByRole('alert')).toHaveTextContent(t.errorSavingSettings);
        expect(screen.getByLabelText(t.username)).toBeValid();
    });
});

describe('SettingsView - a save that fails', () => {
    /** The server as it is when it refuses every save, until the function it returns is called. */
    function refuseSaves(
        refusal: () => Promise<Response> = async () => new Response(null, { status: 500 }),
    ) {
        const respond = fetchApiMock.getMockImplementation()!;
        fetchApiMock.mockImplementation((url: string, init?: RequestInit) =>
            init?.method === 'PUT' ? refusal() : respond(url, init),
        );
        return () => fetchApiMock.mockImplementation(respond);
    }

    const message = () => screen.queryByText(t.errorSavingSettings);

    /** The message is next to the Save button, and nowhere else on the page. */
    async function expectMessageAt(button: string) {
        const save = await screen.findByRole('button', { name: button });
        expect(message()).toBeInTheDocument();
        expect(within(save.parentElement!).getByRole('alert')).toContainElement(message());
    }

    it('says so at the Save button of Profile', async () => {
        const user = userEvent.setup();
        refuseSaves();
        openSettings();
        await user.type(screen.getByLabelText(t.bio), 'x');

        await user.click(saveButton());

        await expectMessageAt(t.saveChanges);
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notesx');
        expect(saveButton()).toBeEnabled();
    });

    it('says so at the Save button of Privacy, and brings it into view there too', async () => {
        const user = userEvent.setup();
        const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
        refuseSaves();
        openSettings();
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(switchNamed(t.publicName));

        await user.click(screen.getByRole('button', { name: t.updatePrivacySettings }));

        await expectMessageAt(t.updatePrivacySettings);
        expect(scrollIntoView.mock.contexts).toHaveLength(1);
        expect(scrollIntoView.mock.contexts[0]).toContainElement(message());
    });

    it("says so in the reader's language when there is no connection", async () => {
        const user = userEvent.setup();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        refuseSaves(() => Promise.reject(new TypeError('Failed to fetch')));
        openSettings();
        await user.type(screen.getByLabelText(t.bio), 'x');

        await user.click(saveButton());

        await expectMessageAt(t.saveChanges);
        expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument();
    });

    it('keeps the message while somebody edits on, until it saves again', async () => {
        const user = userEvent.setup();
        const repair = refuseSaves();
        openSettings();
        await user.type(screen.getByLabelText(t.bio), 'x');
        await user.click(saveButton());
        await expectMessageAt(t.saveChanges);

        await user.type(screen.getByLabelText(t.bio), 'y');
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await expectMessageAt(t.saveChanges);

        repair();
        const release = holdAnswer();
        await user.click(saveButton());
        expect(screen.getByRole('button', { name: messages.common.saving })).toBeDisabled();
        expect(message()).not.toBeInTheDocument();

        release();
        expect(await screen.findByRole('status')).toHaveTextContent(messages.common.success);
        expect(sent).toEqual([{ bio: 'Notesxy', location: 'Cluj-Napoca' }]);
    });

    it('takes the message away once all that it could not save is put back', async () => {
        const user = userEvent.setup();
        refuseSaves();
        openSettings();
        const bio = screen.getByLabelText(t.bio);
        const firstName = screen.getByLabelText(t.firstName);
        await user.type(bio, 'x');
        await user.type(firstName, 'x');
        await user.click(saveButton());
        await user.type(screen.getByLabelText(t.location), '-Napoca');
        await user.type(firstName, '{Backspace}');
        await expectMessageAt(t.saveChanges);

        await user.type(bio, '{Backspace}');

        // The city is still to be saved, but nobody has tried that yet.
        expect(saveButton()).toBeEnabled();
        expect(message()).not.toBeInTheDocument();

        await user.type(bio, 'y');
        expect(message()).not.toBeInTheDocument();
    });

    it('brings the message into view, also for somebody who pressed Enter far above it', async () => {
        const user = userEvent.setup();
        const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
        refuseSaves();
        openSettings();
        const firstName = screen.getByLabelText(t.firstName);

        await user.type(firstName, 'x{Enter}');

        await expectMessageAt(t.saveChanges);
        expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
        expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('alert'));
        expect(firstName).toHaveFocus();
    });

    /** Saves a biography that will be refused, but not yet. */
    async function saveUnanswered() {
        const user = userEvent.setup();
        const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
        refuseSaves();
        const release = holdAnswer();
        openSettings();
        await user.type(screen.getByLabelText(t.bio), 'x');
        await pressSave(user);
        const answer = async () => {
            release();
            await noLongerSaving();
        };
        return { user, scrollIntoView, answer };
    }

    it('brings it into view when a message further up went and moved the page a little', async () => {
        const { scrollIntoView, answer } = await saveUnanswered();
        window.scrollTo(0, 60);

        await answer();

        await expectMessageAt(t.saveChanges);
        expect(scrollIntoView).toHaveBeenCalledOnce();
    });

    it('leaves the page where it is once somebody has scrolled on', async () => {
        const { scrollIntoView, answer } = await saveUnanswered();
        window.scrollTo(0, 500);

        await answer();

        await expectMessageAt(t.saveChanges);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('leaves the page where it is once somebody types on', async () => {
        const { user, scrollIntoView, answer } = await saveUnanswered();
        const bio = screen.getByLabelText(t.bio);
        await user.type(bio, 'y');

        await answer();
        await user.keyboard('z');

        expect(bio).toHaveValue('Notesxyz');
        await expectMessageAt(t.saveChanges);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('leaves the page where it is once somebody has gone to another field', async () => {
        const { user, scrollIntoView, answer } = await saveUnanswered();
        await user.click(screen.getByLabelText(t.firstName));

        await answer();

        await expectMessageAt(t.saveChanges);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('says nothing about a change that was put back meanwhile', async () => {
        const { user, scrollIntoView, answer } = await saveUnanswered();
        await user.type(screen.getByLabelText(t.bio), '{Backspace}');

        await answer();

        // The draft goes last, after the page has drawn the answer.
        await waitFor(() => expect(window.sessionStorage.getItem(draftKey)).toBeNull());
        expect(saveButton()).toBeDisabled();
        expect(message()).not.toBeInTheDocument();
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it.each(['before', 'after'])(
        'says nothing about discarded changes to somebody who flips a switch %s the answer',
        async (order) => {
            const { user, scrollIntoView, answer } = await saveUnanswered();
            await user.click(screen.getByRole('tab', { name: t.privacy }));
            await user.click(await screen.findByRole('button', { name: t.discardChanges }));

            if (order === 'after') await answer();
            await user.click(switchNamed(t.publicName));
            if (order === 'before') await answer();

            expect(screen.getByRole('button', { name: t.updatePrivacySettings })).toBeEnabled();
            expect(message()).not.toBeInTheDocument();
            expect(scrollIntoView).not.toHaveBeenCalled();
        },
    );

    it('does not tell the next account on this page', async () => {
        const user = userEvent.setup();
        refuseSaves();
        const page = openSettings();
        await user.type(screen.getByLabelText(t.bio), 'x');
        await user.click(saveButton());
        await expectMessageAt(t.saveChanges);

        // Somebody else signs in from another tab, and has unsaved changes of their own here.
        window.sessionStorage.setItem(
            'mlcompete:settings-draft:user-456',
            JSON.stringify({ version: 2, changes: { bio: 'Theirs' } }),
        );
        currentUser = settingsUser({ userId: 'user-456' });
        page.rerender(settingsPage());

        expect(await screen.findByLabelText(t.bio)).toHaveValue('Theirs');
        expect(saveButton()).toBeEnabled();
        expect(message()).not.toBeInTheDocument();
    });
});

describe('SettingsView - the draft of unsaved changes', () => {
    it('holds the changed fields only', async () => {
        const user = userEvent.setup();
        openSettings();

        await user.type(screen.getByLabelText(t.bio), 'x');

        expect(JSON.parse(window.sessionStorage.getItem(draftKey)!)).toEqual({
            version: 2,
            changes: { bio: 'Notesx' },
        });
    });

    it('brings the changes back after a reload, and nothing else', async () => {
        const user = userEvent.setup();
        const page = openSettings();
        await findCountrySelector('Moldova');
        await user.type(screen.getByLabelText(t.bio), ' on contests');
        page.unmount();

        Object.assign(stored, {
            location: 'Iași',
            countryCode: 'RO',
            consentGeneralAnouncements: false,
            consentOlympiadAnouncements: false,
        });
        openSettings();

        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes on contests');
        expect(screen.getByLabelText(t.location)).toHaveValue('Iași');
        await findCountrySelector('Romania');
        expect(await saveAndWait()).toEqual({ bio: 'Notes on contests' });
        expect(stored).toMatchObject({
            location: 'Iași',
            countryCode: 'RO',
            consentGeneralAnouncements: false,
            consentOlympiadAnouncements: false,
        });
    });

    it('opens the tab its changes are on, since the next save sends them', async () => {
        const user = userEvent.setup();
        const page = openSettings();
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(switchNamed(t.publicName));
        page.unmount();

        openSettings();

        expect(screen.getByRole('tab', { name: t.privacy })).toHaveAttribute(
            'aria-selected',
            'true',
        );
        expect(switchNamed(t.publicName)).toBeChecked();
        expect(await saveAndWait(t.updatePrivacySettings)).toEqual({ namePublic: true });
    });

    it('leaves the page on Profile when the server has its changes already', async () => {
        const user = userEvent.setup();
        const page = openSettings();
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(switchNamed(t.publicName));
        page.unmount();

        stored.namePublic = true;
        openSettings();

        expect(screen.getByRole('tab', { name: t.profile })).toHaveAttribute(
            'aria-selected',
            'true',
        );
        expect(saveButton()).toBeDisabled();
    });

    it('still clears a country that was cleared before the reload', async () => {
        const user = userEvent.setup();
        const page = openSettings();
        await findCountrySelector('Moldova');
        await user.click(screen.getByRole('button', { name: t.clearCountry }));
        page.unmount();

        openSettings();

        await findCountrySelector(t.selectCountry);
        expect(await saveAndWait()).toEqual({ countryCode: '' });
        expect(stored.countryCode).toBeNull();
    });

    it('is gone once its changes are saved, also when the page was left before the answer', async () => {
        const user = userEvent.setup();
        stored.consentGeneralAnouncements = false;
        const release = holdAnswer();
        const page = openSettings();
        await user.click(screen.getByRole('tab', { name: t.privacy }));
        await user.click(switchNamed(t.consentGeneralAnouncements));
        await user.click(screen.getByRole('button', { name: t.updatePrivacySettings }));
        await waitFor(() => expect(sent).toEqual([{ consentGeneralAnouncements: true }]));
        page.unmount();
        release();
        await savedAndAnswered();

        // Later the unsubscribe link of an email, then the settings again in the same tab.
        stored.consentGeneralAnouncements = false;
        openSettings();

        expect(saveButton()).toBeDisabled();
        await user.type(screen.getByLabelText(t.bio), 'x');
        await saveAndWait();
        expect(sent.at(-1)).toEqual({ bio: 'Notesx' });
    });

    it('is dropped when it holds the whole form, as it did before', async () => {
        window.sessionStorage.setItem(
            draftKey,
            JSON.stringify({ version: 1, form: settingsUser({ bio: 'Unsaved' }) }),
        );
        Object.assign(stored, { consentGeneralAnouncements: false, countryCode: 'RO' });

        openSettings();

        await findCountrySelector('Romania');
        expect(screen.getByLabelText(t.bio)).toHaveValue('Notes');
        expect(saveButton()).toBeDisabled();
        expect(window.sessionStorage.getItem(draftKey)).toBeNull();
    });
});

describe('SettingsView - the Save buttons', () => {
    /** The test DOM has no layout to measure, so this goes by the classes that allow it. */
    function expectTwoLinesAllowed(button: HTMLElement) {
        expect(button).toHaveClass('h-auto', 'whitespace-normal');
        expect(button).not.toHaveClass('h-10');
        expect(button).not.toHaveClass('whitespace-nowrap');
    }

    it('let a text that is too long for one line take two', async () => {
        // The Privacy one in Romanian, for one, on a phone 360 pixels wide.
        const user = userEvent.setup();
        openSettings();
        expectTwoLinesAllowed(saveButton());

        await user.click(screen.getByRole('tab', { name: t.privacy }));

        expectTwoLinesAllowed(screen.getByRole('button', { name: t.updatePrivacySettings }));
    });
});
