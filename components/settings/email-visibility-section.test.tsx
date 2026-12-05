import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import type { EmailVisibility } from '@/lib/types';

vi.mock('@/lib/email-visibility', async () => {
    class EmailVisibilityError extends Error {
        constructor(
            readonly status: number,
            message: string,
        ) {
            super(message);
        }
    }
    return {
        EmailVisibilityError,
        updateEmailVisibility: vi.fn(),
        resendEmailVisibilityConfirmation: vi.fn(),
    };
});

import { EmailVisibilitySection } from '@/components/settings/email-visibility-section';
import {
    EmailVisibilityError,
    resendEmailVisibilityConfirmation,
    updateEmailVisibility,
} from '@/lib/email-visibility';

const ACCOUNT_EMAIL = 'ana@example.com';

const hidden: EmailVisibility = {
    enabled: false,
    enabledAt: null,
    source: null,
    customEmail: null,
    customEmailVerified: false,
    verificationSentAt: null,
    shownEmail: null,
};

function renderSection(initial: EmailVisibility | null = hidden, locale: 'en' | 'ro' = 'en') {
    const onSaved = vi.fn();
    render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'en' ? messages : roMessages}
            timeZone="UTC"
        >
            <EmailVisibilitySection
                accountEmail={ACCOUNT_EMAIL}
                initial={initial}
                onSaved={onSaved}
            />
        </NextIntlClientProvider>,
    );
    return { onSaved };
}

const t = messages.settings.emailVisibility;

describe('EmailVisibilitySection', () => {
    const update = vi.mocked(updateEmailVisibility);
    const resend = vi.mocked(resendEmailVisibilityConfirmation);

    beforeEach(() => {
        update.mockReset();
        resend.mockReset();
    });

    it('is off by default and shows no email or address choice', () => {
        renderSection(null);

        expect(screen.getByRole('switch', { name: t.switchLabel })).not.toBeChecked();
        expect(screen.getByText(t.statusHidden)).toBeInTheDocument();
        expect(screen.queryByRole('radio')).not.toBeInTheDocument();
        expect(screen.queryByText(new RegExp(ACCOUNT_EMAIL))).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: t.save })).toBeDisabled();
    });

    it('turns on with the account email and records it only after saving', async () => {
        update.mockResolvedValue({
            ...hidden,
            enabled: true,
            enabledAt: '2026-12-02T10:00:00Z',
            source: 'ACCOUNT',
            shownEmail: ACCOUNT_EMAIL,
        });
        const { onSaved } = renderSection();

        fireEvent.click(screen.getByRole('switch', { name: t.switchLabel }));
        expect(screen.getByRole('radio', { name: new RegExp(t.accountOption) })).toBeChecked();
        expect(
            screen.getByText(`The address you sign in with: ${ACCOUNT_EMAIL}`),
        ).toBeInTheDocument();
        expect(update).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: t.save }));

        await waitFor(() =>
            expect(update).toHaveBeenCalledWith({
                enabled: true,
                source: 'ACCOUNT',
                customEmail: null,
            }),
        );
        expect(
            await screen.findByText(`Visible on your profile: ${ACCOUNT_EMAIL}`),
        ).toBeInTheDocument();
        expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('validates another address before sending it', async () => {
        renderSection();
        fireEvent.click(screen.getByRole('switch', { name: t.switchLabel }));
        fireEvent.click(screen.getByRole('radio', { name: t.customOption }));
        fireEvent.change(screen.getByLabelText(t.customLabel), {
            target: { value: 'not an address' },
        });
        fireEvent.click(screen.getByRole('button', { name: t.save }));

        expect(await screen.findByRole('alert')).toHaveTextContent(t.invalidAddress);
        expect(update).not.toHaveBeenCalled();
    });

    it('sends another address and waits for its confirmation before showing it', async () => {
        update.mockResolvedValue({
            ...hidden,
            enabled: true,
            enabledAt: '2026-12-02T10:00:00Z',
            source: 'CUSTOM',
            customEmail: 'contact@example.org',
            verificationSentAt: '2026-12-02T10:00:00Z',
        });
        resend.mockResolvedValue({
            ...hidden,
            enabled: true,
            source: 'CUSTOM',
            customEmail: 'contact@example.org',
            verificationSentAt: '2026-12-02T10:05:00Z',
        });
        renderSection();
        fireEvent.click(screen.getByRole('switch', { name: t.switchLabel }));
        fireEvent.click(screen.getByRole('radio', { name: t.customOption }));
        fireEvent.change(screen.getByLabelText(t.customLabel), {
            target: { value: '  contact@example.org ' },
        });
        fireEvent.click(screen.getByRole('button', { name: t.save }));

        await waitFor(() =>
            expect(update).toHaveBeenCalledWith({
                enabled: true,
                source: 'CUSTOM',
                customEmail: 'contact@example.org',
            }),
        );
        expect(
            await screen.findByText(
                'Waiting for confirmation. We sent a link to contact@example.org; nothing is shown until it is confirmed.',
            ),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: t.resend }));
        await waitFor(() => expect(resend).toHaveBeenCalledTimes(1));
        expect(await screen.findByRole('status')).toHaveTextContent(t.resent);
    });

    it('explains the rate limit and can turn visibility off again', async () => {
        update.mockRejectedValueOnce(new EmailVisibilityError(429, 'Too many'));
        renderSection({
            ...hidden,
            enabled: true,
            enabledAt: '2026-12-02T10:00:00Z',
            source: 'ACCOUNT',
            shownEmail: ACCOUNT_EMAIL,
        });

        fireEvent.click(screen.getByRole('switch', { name: t.switchLabel }));
        fireEvent.click(screen.getByRole('button', { name: t.save }));
        expect(await screen.findByRole('alert')).toHaveTextContent(t.tooSoon);

        update.mockResolvedValueOnce(hidden);
        fireEvent.click(screen.getByRole('button', { name: t.save }));
        await waitFor(() =>
            expect(update).toHaveBeenLastCalledWith({
                enabled: false,
                source: null,
                customEmail: null,
            }),
        );
        expect(await screen.findByText(t.statusHidden)).toBeInTheDocument();
    });

    it('has Romanian strings', () => {
        renderSection(null, 'ro');

        expect(
            screen.getByRole('switch', { name: roMessages.settings.emailVisibility.switchLabel }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(roMessages.settings.emailVisibility.statusHidden),
        ).toBeInTheDocument();
    });
});
