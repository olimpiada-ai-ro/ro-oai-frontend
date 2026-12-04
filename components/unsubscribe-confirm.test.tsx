import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';

const mocks = vi.hoisted(() => ({ replace: vi.fn(), confirmUnsubscribe: vi.fn() }));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/unsubscribe', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/unsubscribe')>()),
    confirmUnsubscribe: mocks.confirmUnsubscribe,
}));

import { UnsubscribeConfirm } from '@/components/unsubscribe-confirm';

/** A link's token: the payload names the user, the topic and the expiry. */
function token(topic: string): string {
    const payload = btoa(`user-1\n${topic}\n1830000000`)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${payload}.c2lnbmF0dXJl`;
}

function renderConfirm(linkToken: string, locale: 'ro' | 'en' = 'ro') {
    return render(
        <NextIntlClientProvider
            locale={locale}
            messages={locale === 'ro' ? roMessages : enMessages}
        >
            <UnsubscribeConfirm token={linkToken} />
        </NextIntlClientProvider>,
    );
}

describe('UnsubscribeConfirm', () => {
    beforeEach(() => {
        mocks.replace.mockReset();
        mocks.confirmUnsubscribe.mockReset();
    });

    it('names the recap email of a link from that email (R-06)', () => {
        renderConfirm(token('RECAP'));

        expect(
            screen.getByText('Nu mai vrei să primești rezumatele de după runde?'),
        ).toBeInTheDocument();
        // Reminders of the rounds they joined are a different email and keep coming.
        expect(
            screen.getByText(/memento-urile rundelor la care te-ai înscris/),
        ).toBeInTheDocument();
    });

    it('names it in English too', () => {
        renderConfirm(token('RECAP'), 'en');
        expect(
            screen.getByText('Stop receiving the recap emails after rounds?'),
        ).toBeInTheDocument();
    });

    it('still names the weekly digest', () => {
        renderConfirm(token('DIGEST'));
        expect(
            screen.getByText('Nu mai vrei să primești rezumatul săptămânal?'),
        ).toBeInTheDocument();
    });

    it('applies the link only after the reader confirms', async () => {
        mocks.confirmUnsubscribe.mockResolvedValue('done');
        const recap = token('RECAP');
        renderConfirm(recap);
        expect(mocks.confirmUnsubscribe).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole('button', { name: 'Da, dezabonează-mă' }));

        expect(mocks.confirmUnsubscribe).toHaveBeenCalledWith(recap);
        await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/unsubscribe/success'));
    });

    it('asks in general terms about a topic it does not know', () => {
        renderConfirm(token('SOMETHING_NEW'));
        expect(screen.getByText('Nu mai vrei să primești aceste emailuri?')).toBeInTheDocument();
    });
});
