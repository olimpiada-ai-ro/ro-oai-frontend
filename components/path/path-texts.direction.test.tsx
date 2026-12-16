import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type { PathModuleDetail } from '@/lib/onia-path';

const rain = vi.hoisted(() => ({
    // Modules, lessons and rounds are written in Romanian and English only.
    slug: 'first-models',
    position: 1,
    title: 'Primele modele',
    titleEn: 'First models (week 1)',
    summary: 'De unde începi?',
    summaryEn: 'Where do you start?',
    weekFrom: 1,
    weekTo: 2,
    progress: { done: 0, total: 4 },
    status: 'NOT_STARTED',
    current: false,
    scheduled: false,
    lessons: [
        {
            id: 1,
            title: 'Va ploua?',
            titleEn: 'Will it rain?',
            courseId: 'a',
            lessonId: 'b',
            url: 'https://example.test',
            done: false,
        },
    ],
    problems: [
        {
            id: 2,
            title: 'Iris (ușor)',
            titleEn: 'Iris (easy)',
            targetScore: null,
            done: false,
            problem: { id: 3, title: 'Iris', difficulty: 'EASY', lastAttemptedScore: null },
        },
    ],
    readings: [],
    checkpoint: {
        done: false,
        rounds: [
            {
                competitionId: 9,
                name: 'Runda 1',
                nameEn: 'Round 1 (practice)',
                durationMinutes: 90,
                done: false,
            },
        ],
    },
    previousSlug: null,
    nextSlug: null,
    enrollment: null,
})) as unknown as PathModuleDetail;

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('next-auth/next', () => ({ getServerSession: async () => null }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/seo/page-metadata', () => ({ generatePathModuleMetadata: () => ({}) }));
vi.mock('@/lib/onia-path', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/onia-path')>()),
    fetchPathModule: async () => ({ kind: 'found', module: rain }),
}));

import PathModulePage from '@/app/[locale]/roadmap/modules/[slug]/page';
import { PathLibrary } from '@/components/path/path-library';
import { PathModuleCard } from '@/components/path/path-module-card';
import { PathNextStepLink } from '@/components/path/path-next-step';
import RoadmapDetails from '@/components/roadmap-details';

const library = [
    {
        id: 1,
        title: 'Course notes (2026)',
        slug: 'notes',
        children: [{ id: 2, title: 'What is pandas?', slug: 'pandas', children: [] }],
    },
];

describe('the English texts of the ONIA path on the Arabic site', () => {
    afterEach(cleanup);

    it('run from left to right in the list of modules', async () => {
        renderOnArabicPage(await PathModuleCard({ module: rain, locale: 'ar', signedIn: false }));
        expect(directionOf('First models (week 1)')).toBe('ltr');
        expect(directionOf('Where do you start?')).toBe('ltr');
    });

    it('run from left to right on the page of a module', async () => {
        renderOnArabicPage(
            await PathModulePage({ params: Promise.resolve({ slug: 'first-models' }) }),
        );
        for (const text of [
            'Where do you start?',
            'Will it rain?',
            'Iris (easy)',
            'Round 1 (practice)',
        ]) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right in the next step', async () => {
        renderOnArabicPage(
            await PathNextStepLink({
                locale: 'ar',
                step: {
                    moduleSlug: 'first-models',
                    moduleTitle: 'Primele modele',
                    moduleTitleEn: null,
                    kind: 'PROBLEM',
                    title: 'Iris (ușor)',
                    titleEn: 'Iris (easy)',
                    url: null,
                    problemId: 3,
                    competitionId: null,
                },
            }),
        );
        expect(directionOf('Iris (easy)')).toBe('ltr');
    });

    it('run from left to right in the library, and beside one of its pages', async () => {
        const { unmount } = renderOnArabicPage(
            await PathLibrary({ entries: library, locale: 'ar' }),
        );
        expect(directionOf('Course notes (2026)')).toBe('ltr');
        expect(directionOf('What is pandas?')).toBe('ltr');
        unmount();

        renderOnArabicPage(
            <RoadmapDetails
                page={{ title: 'What is pandas?', slug: 'pandas', html: '<p>Text.</p>' }}
                tree={library}
            />,
        );
        // In the heading and, twice, in the list of pages.
        expect(directionOf('Course notes (2026)')).toBe('ltr');
        expect(directionOf('What is pandas?')).toBe('ltr');
    });
});
