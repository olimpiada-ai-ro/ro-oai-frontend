import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { ArchivedRoundLinks } from '@/components/archived-round-links';
import { exams } from '@/lib/olympiad-archive';
import { BASE_URL } from '@/lib/seo/config';
import ArchivePage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({ setRequestLocale: vi.fn() }));
vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error('not-found');
    },
    permanentRedirect: (url: string) => {
        throw new Error('redirect ' + url);
    },
}));
vi.mock('@/i18n/routing', () => ({ Link: 'a' }));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'sans', variable: '--font-platform-sans' },
    platformDisplay: { variable: '--font-platform-display' },
}));

describe('olympiad archives', () => {
    it.each(['ro', 'en'] as const)(
        'links the visible %s tasks in order, including language exceptions',
        async (locale) => {
            for (const exam of exams) {
                const params = Promise.resolve({ exam, locale });
                const metadata = await generateMetadata({ params });
                const url = (lang: string) => BASE_URL + '/' + lang + '/olympiads/' + exam;
                expect(metadata.alternates).toEqual({
                    canonical: url(locale),
                    languages: { ro: url('ro'), en: url('en'), 'x-default': url('en') },
                });
                expect(String(metadata.title).length).toBeLessThanOrEqual(60);
                expect(metadata.description!.length).toBeLessThanOrEqual(160);
                const el = document.createElement('main');
                el.innerHTML = renderToStaticMarkup(await ArchivePage({ params }));
                expect(el.querySelectorAll('h1')).toHaveLength(1);
                const links = Array.from(el.querySelectorAll('a[href*="/problems/"]'), (a) =>
                    a.getAttribute('href')!,
                );
                expect(new Set(links).size).toBe(exam === 'onia' ? 20 : 14);
                const schemas = Array.from(
                    el.querySelectorAll('script[type="application/ld+json"]'),
                    (s) => JSON.parse(s.textContent!),
                );
                expect(schemas[1].url).toBe(url(locale));
                expect(
                    schemas[1].mainEntity.itemListElement.map((item: { url: string }) => item.url),
                ).toEqual(links.map((href) => BASE_URL + href));
                if (exam === 'onia') {
                    expect(el.querySelector('a[href="/ro/competitions/14"]')).toBeTruthy();
                    expect(links).toContain('/' + locale + '/problems/188');
                    expect(links).toContain('/ro/problems/250');
                } else {
                    expect(links).toContain('/' + locale + '/problems/302');
                    expect(links).toContain('/ro/problems/282');
                    expect(
                        el.querySelector('a[href="/' + locale + '/competitions/31"]'),
                    ).toBeTruthy();
                }
                if (locale === 'en') {
                    for (const a of el.querySelectorAll('a[href^="/ro/"]'))
                        expect(a.textContent).toContain('(RO)');
                }
            }
        },
    );
    it('limits the links on event pages to published rounds', () => {
        const html = (id: number, locale: string) =>
            renderToStaticMarkup(<ArchivedRoundLinks id={id} locale={locale} />);
        expect(html(14, 'ro')).toContain('href="/ro/problems/198"');
        expect(html(14, 'en')).toBe('');
        expect(html(26, 'en')).toContain('href="/en/problems/300"');
        expect(html(999, 'ro')).toBe('');
    });
    it('redirects untranslated locales and rejects unknown archives', async () => {
        await expect(
            ArchivePage({ params: Promise.resolve({ exam: 'onia', locale: 'de' }) }),
        ).rejects.toThrow('redirect /en/olympiads/onia');
        await expect(
            ArchivePage({ params: Promise.resolve({ exam: 'unknown', locale: 'en' }) }),
        ).rejects.toThrow('not-found');
    });
});
