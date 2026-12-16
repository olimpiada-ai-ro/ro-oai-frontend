import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useFormatter, useLocale, useTranslations } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { answerAsChrome } from '@/lib/__tests__/chrome-intl';

const written: string[] = [];

/** A page as the site's are: one date from `Intl`, one from next-intl, a number inside a text. */
function Page() {
    const date = new Date('2026-12-11T15:40:00Z');
    const options = { dateStyle: 'long', timeZone: 'Europe/Bucharest' } as const;
    const ended = new Intl.DateTimeFormat(useLocale(), options).format(date);
    const begun = useFormatter().dateTime(date, options);
    const found = useTranslations()('found', { count: 12345 });
    const text = [ended, begun, found].join(' | ');
    written.push(text);
    return <p>{text}</p>;
}

async function renderPage(locale: string) {
    const { GeorgianKazakhFormats } = await import('./georgian-kazakh-formats');
    return render(
        <GeorgianKazakhFormats>
            <NextIntlClientProvider
                locale={locale}
                messages={{ found: '{count, plural, one {# XP} other {# XP}}' }}
                timeZone="Europe/Bucharest"
            >
                <Page />
            </NextIntlClientProvider>
        </GeorgianKazakhFormats>,
    );
}

describe('a Georgian or Kazakh page in Chrome', () => {
    beforeEach(() => {
        // Each test opens its page for the first time: nothing is loaded yet.
        vi.resetModules();
        written.length = 0;
    });

    afterEach(() => {
        cleanup();
        vi.doUnmock('@/lib/georgian-kazakh-intl');
        vi.restoreAllMocks();
    });

    it.each([
        ['ka', '11 დეკემბერი, 2026 | 11 დეკემბერი, 2026 | 12\u00a0345 XP'],
        ['kk', '2026 ж. 11 желтоқсан | 2026 ж. 11 желтоқсан | 12\u00a0345 XP'],
    ])(
        'is drawn with its own dates and numbers, and never before it has them: %s',
        async (locale, text) => {
            answerAsChrome();
            await renderPage(locale);
            expect(
                await screen.findByText(text, { normalizer: (found) => found }),
            ).toBeInTheDocument();
            expect(new Set(written)).toEqual(new Set([text]));
        },
    );

    it("is drawn with the browser's dates if the formats do not arrive", async () => {
        answerAsChrome();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.doMock('@/lib/georgian-kazakh-intl', () => {
            throw new Error('Loading the chunk failed');
        });
        await renderPage('ka');
        expect(
            await screen.findByText('December 11, 2026 | December 11, 2026 | 12,345 XP'),
        ).toBeInTheDocument();
    });
});
