import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { PracticeLinks, RelatedPractice } from '@/components/practice-links';
import { PRACTICE_GUIDES } from '@/lib/practice-guides';
import { BASE_URL } from '@/lib/seo/config';
import PracticePage, { generateMetadata } from './page';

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

describe('public practice guides', () => {
    it.each(['ro', 'en'] as const)(
        'publishes worked examples and localised links in the initial %s response',
        async (locale) => {
            const nav = renderToStaticMarkup(<PracticeLinks locale={locale} />);
            expect(nav).toContain('href="/olympiads/onia"');
            expect(nav).toContain('href="/olympiads/ioai"');
            const titles = new Set();
            for (const guide of PRACTICE_GUIDES) {
                const path = '/practice/' + guide.topic;
                const params = Promise.resolve({ locale, topic: guide.topic });
                const metadata = await generateMetadata({ params });
                const canonical = BASE_URL + '/' + locale + path;
                expect(metadata.alternates).toEqual({
                    canonical,
                    languages: {
                        ro: BASE_URL + '/ro' + path,
                        en: BASE_URL + '/en' + path,
                        'x-default': BASE_URL + '/en' + path,
                    },
                });
                expect(metadata.openGraph?.url).toBe(canonical);
                expect(metadata.title).toBe(guide.title[locale] + ' | MLCompete');
                expect(String(metadata.title).length).toBeLessThanOrEqual(60);
                expect(metadata.description!.length).toBeLessThanOrEqual(160);
                titles.add(metadata.title);
                expect(nav).toContain('href="' + path + '"');
                const main = document.createElement('main');
                main.innerHTML = renderToStaticMarkup(await PracticePage({ params }));
                expect(main.querySelectorAll('h1')).toHaveLength(1);
                expect(main.querySelector('code')?.textContent).toBe(guide.code);
                expect(main.querySelector('samp')?.textContent).toBe(guide.result);
                expect(main.querySelectorAll('details')).toHaveLength(2);
                expect(
                    main.querySelector('a[href^="https://ai-academia.ro/"]')?.getAttribute('href'),
                ).toBe(
                    'https://ai-academia.ro/' +
                        (locale === 'ro' ? 'ro/cursuri/' : 'en/courses/') +
                        guide.lesson.course +
                        (locale === 'ro' ? '/lectii/' : '/lessons/') +
                        guide.lesson.slug,
                );
                const schemas = Array.from(
                    main.querySelectorAll('script[type="application/ld+json"]'),
                    (node) => JSON.parse(node.textContent!),
                );
                expect(schemas.map((data) => data['@type'])).toEqual([
                    'BreadcrumbList',
                    'CollectionPage',
                ]);
                expect(schemas[1].url).toBe(canonical);
                expect(schemas[1].mainEntity.itemListElement).toHaveLength(3);
                for (const task of guide.tasks) {
                    const href = '/problems/' + task.id;
                    expect(main.querySelector('a[href="' + href + '"]')?.textContent).toContain(
                        task.title[locale],
                    );
                    const link = renderToStaticMarkup(
                        <RelatedPractice
                            locale={locale}
                            problem={{ id: task.id, isInOngoingCompetition: false }}
                        />,
                    );
                    expect(link).toContain('href="' + path + '"');
                }
            }
            expect(titles.size).toBe(6);
        },
    );

    it('does not silently serve other languages or unknown topics as duplicate pages', async () => {
        for (const method of [PracticePage, generateMetadata]) {
            await expect(
                method({ params: Promise.resolve({ locale: 'fr', topic: 'nlp' }) }),
            ).rejects.toThrow('redirect /en/practice/nlp');
            await expect(
                method({ params: Promise.resolve({ locale: 'ro', topic: 'bad-slug' }) }),
            ).rejects.toThrow('not-found');
        }
        expect(renderToStaticMarkup(<PracticeLinks locale="fr" />)).toBe('');
    });

    it('avoids test submissions and live rounds and favours the most specific subject', () => {
        const problem = {
            id: 123456,
            isInOngoingCompetition: false,
            skillTags: ['CLASSIFICATION', 'NLP'] as ('CLASSIFICATION' | 'NLP')[],
        };
        expect(renderToStaticMarkup(<RelatedPractice locale="en" problem={problem} />)).toContain(
            '/practice/nlp',
        );
        expect(
            renderToStaticMarkup(
                <RelatedPractice locale="en" problem={{ ...problem, testAccess: true }} />,
            ),
        ).toBe('');
        expect(
            renderToStaticMarkup(
                <RelatedPractice
                    locale="en"
                    problem={{ ...problem, isInOngoingCompetition: true }}
                />,
            ),
        ).toBe('');
    });
});
