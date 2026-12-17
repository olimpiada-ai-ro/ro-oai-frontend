import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { HomeJourney } from './home-journey';

vi.mock('@/i18n/routing', () => ({ Link: () => null }));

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
