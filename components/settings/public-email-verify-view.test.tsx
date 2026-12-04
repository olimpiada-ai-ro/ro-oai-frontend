import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';

const searchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({ useSearchParams: () => searchParams }));
vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'onest', variable: '--font-onest' }),
    Unbounded: () => ({ className: 'unbounded', variable: '--font-unbounded' }),
}));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...props }: React.ComponentProps<'a'>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
}));
vi.mock('@/lib/email-visibility', async () => {
    class EmailVisibilityError extends Error {
        constructor(
            readonly status: number,
            message: string,
        ) {
            super(message);
        }
    }
    return { EmailVisibilityError, verifyPublicEmail: vi.fn() };
});

import { PublicEmailVerifyView } from '@/components/settings/public-email-verify-view';
import { EmailVisibilityError, verifyPublicEmail } from '@/lib/email-visibility';

function renderView() {
    return render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
            <PublicEmailVerifyView />
        </NextIntlClientProvider>,
    );
}

describe('PublicEmailVerifyView', () => {
    const verify = vi.mocked(verifyPublicEmail);

    beforeEach(() => {
        verify.mockReset();
        for (const key of [...searchParams.keys()]) searchParams.delete(key);
        window.history.replaceState(null, '', '/en/settings/public-email/verify?token=abc');
    });

    it('confirms once with the token and removes it from the address bar', async () => {
        searchParams.set('token', 'abc');
        verify.mockResolvedValue({ verified: true, username: 'ana-pop' });

        renderView();

        expect(
            await screen.findByText('Address confirmed. It is now shown on the profile ana-pop.'),
        ).toBeInTheDocument();
        expect(verify).toHaveBeenCalledTimes(1);
        expect(verify).toHaveBeenCalledWith('abc');
        expect(window.location.search).toBe('');
    });

    it('explains an expired link', async () => {
        searchParams.set('token', 'old');
        verify.mockRejectedValue(new EmailVisibilityError(410, 'expired'));

        renderView();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            messages.publicEmailVerify.expired,
        );
    });

    it('explains an unknown or used link', async () => {
        searchParams.set('token', 'used');
        verify.mockRejectedValue(new EmailVisibilityError(404, 'not found'));

        renderView();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            messages.publicEmailVerify.invalid,
        );
    });

    it('does not call the API without a token', async () => {
        renderView();

        await waitFor(() =>
            expect(screen.getByRole('alert')).toHaveTextContent(
                messages.publicEmailVerify.missingToken,
            ),
        );
        expect(verify).not.toHaveBeenCalled();
    });
});
