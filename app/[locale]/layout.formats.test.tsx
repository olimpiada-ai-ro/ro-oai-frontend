import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/font/google', () => {
    const font = () => ({ className: 'font', variable: 'font' });
    return { Inter: font, Onest: font, Unbounded: font };
});
vi.mock('next-intl/navigation', () => ({ createNavigation: () => ({}) }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/auth', () => ({ getSession: async () => null }));
vi.mock('@/lib/appearance-server', () => ({
    getServerAppearancePreferences: async () => ({ uiTheme: 'onia-v2', colorMode: 'light' }),
}));
// The page inside is not drawn here.
vi.mock('@/app/(protected)/layout', () => ({ default: () => null }));

import LocaleLayout from '@/app/[locale]/layout';
import { GeorgianKazakhFormats } from '@/components/georgian-kazakh-formats';
import { SUPPORTED_LOCALES } from '@/lib/types';

const layoutFor = (locale: string): Promise<ReactElement<{ children: ReactElement }>> =>
    LocaleLayout({ children: null, params: Promise.resolve({ locale }) });

describe('formats for languages Chrome cannot write', () => {
    it.each(['ka', 'kk'])('are around the whole page: %s', async (locale) => {
        const layout = await layoutFor(locale);
        expect(layout.type).toBe(GeorgianKazakhFormats);
        expect(layout.props.children).toMatchObject({ type: 'html', props: { lang: locale } });
    });

    it('are not there for the other 28 languages', async () => {
        const others = SUPPORTED_LOCALES.filter((locale) => locale !== 'ka' && locale !== 'kk');
        const layouts = await Promise.all(others.map(layoutFor));
        expect(layouts).toHaveLength(28);
        expect(new Set(layouts.map(({ type }) => type))).toEqual(new Set(['html']));
    });
});
