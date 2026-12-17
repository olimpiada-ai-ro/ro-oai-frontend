import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { HomeJourney } from './home-journey';

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children }: { href: string; children: string }) => <a href={href}>{children}</a>,
}));

it.each([
    ['ro', '/ro/parcursuri/', ['liceu', 'studenti', 'profesionisti']],
    ['en', '/en/tracks/', ['high-school', 'university-students', 'professionals']],
] as const)(
    'links to all three Academy audiences from the %s server HTML',
    (locale, root, paths) => {
        const html = renderToStaticMarkup(
            <HomeJourney locale={locale} steps={[]} ariaLabel="Paths" />,
        );
        for (const path of paths) {
            expect(html).toContain(`href="https://ai-academia.ro${root}${path}"`);
        }
    },
);

it.each(['ro', 'en'] as const)(
    'links directly to the guides and both archives on the %s homepage',
    (locale) => {
        const html = renderToStaticMarkup(
            <HomeJourney locale={locale} steps={[]} ariaLabel="Paths" />,
        );
        for (const topic of [
            'machine-learning',
            'data-exploration',
            'classification',
            'regression',
            'computer-vision',
            'nlp',
        ]) {
            expect(html).toContain(`href="/practice/${topic}"`);
        }
        expect(html).toContain('href="/olympiads/onia"');
        expect(html).toContain('href="/olympiads/ioai"');
        expect(html).toContain(locale === 'ro' ? 'Exerciții în Python' : 'Python practice');
    },
);
it('keeps links to untranslated guides out of other languages', () => {
    const html = renderToStaticMarkup(<HomeJourney locale="fr" steps={[]} ariaLabel="Paths" />);
    expect(html).not.toMatch(/\/(practice|olympiads)\//);
});
