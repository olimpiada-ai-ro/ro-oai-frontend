import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { answerAsChrome } from '@/lib/__tests__/chrome-intl';
import { supplyGeorgianAndKazakh } from '@/lib/georgian-kazakh-intl';
import { SUPPORTED_LOCALES } from '@/lib/types';
import roMessages from '@/locales/ro.json';

vi.mock('@/lib/platform-fonts', () => ({ platformSans: { className: 'font-sans' } }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/de/competitions/7',
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

import { DisqualificationBanner } from '@/components/disqualification-banner';
import { DisqualificationModal } from '@/components/disqualification-modal';

// Set by the machine's own clock, so that its time zone does not matter.
const moment = new Date(2026, 11, 11, 17, 40, 5);

const inLanguage = (locale: string, children: ReactNode) => (
    <NextIntlClientProvider locale={locale} messages={roMessages} timeZone="Europe/Bucharest">
        {children}
    </NextIntlClientProvider>
);

describe('when a participant was disqualified', () => {
    it.each([
        ['ro', '11.12.2026, 17:40'],
        ['de', '11.12.26, 17:40'],
        ['sv', '2026-12-11 17:40'],
        ['ka', '11.12.26, 17:40'],
    ])(
        'is in the language of the page from the first drawing, the server’s: %s',
        (locale, text) => {
            const banner = (
                <DisqualificationBanner reason={null} disqualifiedAt={moment.toISOString()} />
            );
            const html = renderToString(inLanguage(locale, banner)).replaceAll('<!-- -->', '');
            expect(html).toContain(`: ${text}</p>`);
        },
    );

    const renderModal = (locale: string, timestamp = moment.toISOString()) =>
        render(
            inLanguage(
                locale,
                <DisqualificationModal
                    open
                    competitionName="ONIA"
                    reason="SEB"
                    timestamp={timestamp}
                    onAcknowledge={() => {}}
                />,
            ),
        );
    const asWritten = { normalizer: (text: string) => text };

    it.each(SUPPORTED_LOCALES)('is told to the second, as before: %s', (locale) => {
        renderModal(locale);
        expect(screen.getByText(moment.toLocaleString(locale), asWritten)).toBeInTheDocument();
    });

    it('is told all the same when nobody knows when', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        renderModal('de', 'unknown');
        expect(screen.getByRole('alertdialog')).toHaveTextContent('ONIA');
    });

    it.each([
        ['ka', '11.12.2026, 17:40:05'],
        ['kk', '11.12.2026, 17:40:05'],
    ])('is in the language of the page in Chrome too: %s', (locale, text) => {
        answerAsChrome();
        supplyGeorgianAndKazakh();
        renderModal(locale);
        expect(screen.getByText(text)).toBeInTheDocument();
    });
});
