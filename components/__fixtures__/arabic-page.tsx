import { DirectionProvider } from '@radix-ui/react-direction';
import { render } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import type { AnchorHTMLAttributes, ReactNode } from 'react';

import messages from '@/locales/ar.json';

/** Draws something on a page of the Arabic site, as the locale layout does. */
export function renderOnArabicPage(content: ReactNode) {
    document.documentElement.dir = 'rtl';
    return render(
        <NextIntlClientProvider locale="ar" messages={messages} timeZone="UTC">
            <DirectionProvider dir="rtl">{content}</DirectionProvider>
        </NextIntlClientProvider>,
    );
}

/**
 * Which way a text on the page runs, by the `dir` on it or the nearest one around it; a `<bdi>`
 * without one finds out by itself ("auto"). A text that stands there more than once and runs
 * both ways gives both.
 */
export function directionOf(text: string) {
    const holders = [...document.body.querySelectorAll('*')].filter(
        (element) =>
            element.textContent === text &&
            ![...element.children].some((child) => child.textContent === text),
    );
    if (holders.length === 0) throw new Error(`Not on the page: ${text}`);
    const directions = holders.map(
        (holder) => holder.closest('[dir], bdi')!.getAttribute('dir') ?? 'auto',
    );
    return [...new Set(directions)].join(' and ');
}

/** A text as it stands inside a translated sentence: between marks that run it from left to right. */
export const setApart = (text: string) =>
    String.fromCharCode(0x2066) + text + String.fromCharCode(0x2069);

/** In place of `next-intl/server`: what a server component asks for, in Arabic. */
export const arabicServer = {
    getLocale: async () => 'ar',
    getTranslations: async (asked?: string | { namespace?: string }) =>
        createTranslator({
            locale: 'ar',
            messages,
            timeZone: 'UTC',
            namespace: (typeof asked === 'string' ? asked : asked?.namespace) as never,
        }),
    setRequestLocale: () => {},
};

/** In place of `@/i18n/routing`: plain links. */
export const plainRouting = {
    Link: ({
        href,
        locale: _locale,
        ...props
    }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
        href: unknown;
        locale?: string;
    }) => <a href={typeof href === 'string' ? href : '#'} {...props} />,
    usePathname: () => '/problems',
    useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
};
