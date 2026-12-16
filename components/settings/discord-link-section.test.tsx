import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DiscordLinkSection } from '@/components/settings/discord-link-section';
import { fetchApi } from '@/lib/api';
import en from '@/locales/en.json';
import ro from '@/locales/ro.json';

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

const api = vi.mocked(fetchApi);
const code = 'example-code-123456789';
const issued = () =>
    Response.json({ code, expiresAt: new Date(Date.now() + 300_000).toISOString() });
const status = (linked: boolean) => Response.json({ linked });
const button = (name: string) => screen.findByRole('button', { name });

function renderCard(locale = 'en') {
    return render(
        <NextIntlClientProvider locale={locale} messages={locale === 'ro' ? ro : en}>
            <DiscordLinkSection />
        </NextIntlClientProvider>,
    );
}

afterEach(() => {
    cleanup();
    api.mockReset();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('DiscordLinkSection', () => {
    it.each([404, 503])('stays hidden if the endpoint returns %s', async (status) => {
        api.mockResolvedValueOnce(new Response(null, { status }));
        await act(async () => {
            renderCard();
        });
        expect(api).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/discord\/link$/),
            { method: 'GET' },
            { background: true },
        );
        expect(screen.queryByRole('region')).toBeNull();
    });

    it('offers the ONIA invite separately from the members-only guide before linking', async () => {
        api.mockResolvedValueOnce(status(false));
        renderCard();
        const invite = await screen.findByRole('link', { name: 'Join the ONIA server' });
        expect(invite).toHaveAttribute('href', 'https://discord.gg/Mb2Dxzw8EV');
        expect(invite).toHaveAttribute('target', '_blank');
        expect(invite).toHaveAttribute('rel', 'noopener noreferrer');
        expect(screen.getByRole('link', { name: en.settings.discord.guide })).toBeVisible();
        expect(api).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            'en',
            'five minutes',
            'Never post the code in chat',
            'posts your stats in the channel',
            'Share',
        ],
        [
            'ro',
            'cinci minute',
            'Nu trimite codul în chat',
            'îți publică rezultatele în canal',
            'Distribuie',
        ],
    ])(
        'explains linking and public replies before generating a code in %s',
        async (locale, validity, warning, visibility, share) => {
            api.mockResolvedValueOnce(status(false));
            renderCard(locale);
            const [generate, instructions] = await screen.findAllByRole('listitem');
            expect(generate).toHaveTextContent('MLCompete');
            expect(generate).toHaveTextContent(validity);
            expect(instructions).toHaveTextContent('ONIA');
            expect(instructions).toHaveTextContent('#mlcompete');
            expect(instructions).toHaveTextContent(warning);
            for (const command of [
                '/link',
                'code',
                '/progress',
                'private:True',
                '/challenge',
                '/help',
                '/unlink',
            ]) {
                expect(screen.getByText(command)).toHaveAttribute('dir', 'ltr');
            }
            expect(screen.getByText('/progress').parentElement).toHaveTextContent(visibility);
            expect(screen.getByText(share)).toBeVisible();
            expect(api).toHaveBeenCalledTimes(1);
        },
    );

    it('only creates a code on request, copies just the code and clears it when linked', async () => {
        const user = userEvent.setup();
        const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
        api.mockResolvedValueOnce(status(false))
            .mockResolvedValueOnce(issued())
            .mockResolvedValueOnce(status(false))
            .mockResolvedValueOnce(status(true))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        renderCard('ro');
        const create = await button(ro.settings.discord.create);
        expect(api).toHaveBeenCalledTimes(1);
        expect(screen.getByText('/progress')).toBeVisible();
        await user.click(create);
        expect(api).toHaveBeenLastCalledWith(expect.stringMatching(/\/api\/discord\/link$/), {
            method: 'POST',
        });
        expect(await screen.findByText(code)).toHaveAttribute('dir', 'ltr');
        expect(screen.getByText(/Copiază codul de mai jos/)).toBeVisible();
        expect(screen.queryByText(ro.settings.discord.generate)).toBeNull();
        expect(screen.getByText('/link').parentElement).toHaveTextContent('#mlcompete');
        const guide = screen.getByRole('link', { name: 'Ghid pentru MLCompete și Academia AI' });
        expect(guide).toHaveAttribute(
            'href',
            'https://discord.com/channels/1442589406413459611/1582843624302059610',
        );
        expect(guide).toHaveAttribute('rel', 'noopener noreferrer');
        await user.click(await button(ro.common.copyCode));
        expect(clipboard).toHaveBeenCalledWith(code);
        expect(await screen.findByText(ro.common.codeCopied)).toBeVisible();
        await user.click(await button(ro.settings.discord.check));
        expect(await screen.findByText(ro.settings.discord.unlinked)).toBeVisible();
        expect(screen.getByText(code)).toBeVisible();
        await user.click(await button(ro.settings.discord.check));
        expect(await screen.findByText(ro.settings.discord.linked)).toBeVisible();
        expect(screen.queryByText(code)).toBeNull();
        expect(screen.queryByText('/link')).toBeNull();
        expect(screen.getByText('/progress')).toBeVisible();
        expect(screen.getByText('/unlink')).toBeVisible();
        await user.click(await button(ro.settings.discord.unlink));
        expect(api).toHaveBeenLastCalledWith(expect.stringMatching(/\/api\/discord\/link$/), {
            method: 'DELETE',
        });
        expect(await button(ro.settings.discord.create)).toBeEnabled();
    });

    it('offers manual copying if clipboard access is denied and revokes pending codes on cancel', async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Denied'));
        api.mockResolvedValueOnce(status(false))
            .mockResolvedValueOnce(issued())
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        renderCard();
        await user.click(await button(en.settings.discord.create));
        await user.click(await button('Copy code'));
        expect(await screen.findByText(en.settings.discord.copyFailed)).toBeVisible();
        expect(screen.getByText(code)).toBeVisible();
        await user.click(await button('Cancel'));
        expect(api).toHaveBeenLastCalledWith(expect.anything(), { method: 'DELETE' });
        expect(screen.queryByText(code)).toBeNull();
    });

    it('expires the code and offers a replacement', async () => {
        api.mockResolvedValueOnce(status(false));
        renderCard();
        const create = await button(en.settings.discord.create);
        vi.useFakeTimers();
        api.mockResolvedValueOnce(issued());
        await act(async () => {
            fireEvent.click(create);
        });
        expect(screen.getByText(code)).toBeVisible();
        await act(async () => vi.advanceTimersByTimeAsync(300_000));
        expect(screen.queryByText(code)).toBeNull();
        expect(screen.getByText(en.settings.discord.expired)).toBeVisible();
        expect(screen.getByRole('button', { name: en.settings.discord.create })).toBeVisible();
    });

    it('handles a completed link in another tab and keeps it visible when deletion fails', async () => {
        const user = userEvent.setup();
        api.mockResolvedValueOnce(status(false))
            .mockResolvedValueOnce(new Response(null, { status: 409 }))
            .mockRejectedValueOnce(new Error('offline'));
        renderCard();
        await user.click(await button(en.settings.discord.create));
        await user.click(await button('Disconnect'));
        expect(await screen.findByText(en.settings.discord.error)).toBeVisible();
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Disconnect' })).toBeEnabled(),
        );
    });
});
