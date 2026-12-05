import * as fs from 'fs';
import * as path from 'path';

import { describe, expect, it } from 'vitest';

import { SEO_LIMITS } from './config';
import {
    fitPageTitle,
    generateCompetitionMetadata,
    generateProblemMetadata,
} from './page-metadata';
import { SUPPORTED_LOCALES } from '@/lib/types';

type DifficultyMessages = {
    problems: { difficulty: string };
    difficulty: Record<string, string>;
};

function localeMessages(locale: string): DifficultyMessages {
    const file = path.join(__dirname, '..', '..', 'locales', `${locale}.json`);
    return JSON.parse(fs.readFileSync(file, 'utf8')) as DifficultyMessages;
}

// The fields of GET /problems/92 that the metadata reads (production, 2 December 2026).
const museums = {
    id: 92,
    title: 'Muzeele din România (9-10)',
    titleEn: 'Museums in Romania (9-10)',
    titleDe: 'Museen in Rumänien (9-10)',
    titleZhCn: '罗马尼亚的博物馆 (9-10)',
    shortDescription:
        'Problema presupune realizarea unei analize exploratorii asupra unui set de date ce conține informații despre muzeele din România.',
    shortDescriptionEn:
        '<p>The problem involves performing an exploratory analysis on a dataset containing information about museums in Romania.</p>\n',
    difficulty: 'EASY',
    author: 'ONIA',
};

function museumsName(locale: string): string {
    if (locale === 'ro') return museums.title;
    if (locale === 'de') return museums.titleDe;
    if (locale === 'zh-CN') return museums.titleZhCn;
    return museums.titleEn;
}

// #248 and #250 have only this title, which differs in the grade alone.
function genderBias(id: number, grade: string) {
    return {
        id,
        title: `Gender biases shall not pass: Test-time debiasing of pretrained embeddings (${grade})`,
        shortDescription: 'Test-time debiasing of pretrained embeddings.',
        difficulty: 'HARD',
        author: 'ONIA',
    };
}

describe('problem page title', () => {
    it('uses the Romanian title and difficulty on Romanian pages', async () => {
        const metadata = await generateProblemMetadata(museums, 'ro');

        expect(metadata.title).toBe('Muzeele din România (9-10) - Dificultate: Ușor');
        expect(metadata.openGraph.title).toBe(metadata.title);
        expect(metadata.twitter.title).toBe(metadata.title);
        expect(metadata.description).toBe(museums.shortDescription);
    });

    it('uses the English title on English pages', async () => {
        const metadata = await generateProblemMetadata(museums, 'en');

        expect(metadata.title).toBe('Museums in Romania (9-10) - Difficulty: Easy');
    });

    it.each([...SUPPORTED_LOCALES])(
        'names each difficulty in %s and stays within the limit',
        async (locale) => {
            const { problems, difficulty: levels } = localeMessages(locale);

            for (const difficulty of ['EASY', 'MEDIUM', 'HARD']) {
                const metadata = await generateProblemMetadata({ ...museums, difficulty }, locale);
                const level = levels[difficulty.toLowerCase()];
                const title = `${museumsName(locale)} - ${problems.difficulty}: ${level}`;

                expect(level).toBeTruthy();
                // Titles under SEO_LIMITS.title.min also get the site name.
                expect([title, `${title} | MLCompete`]).toContain(metadata.title);
                expect(metadata.title.length).toBeLessThanOrEqual(SEO_LIMITS.title.max);
            }
        },
    );

    it('keeps the grade when it shortens a long title, so twins stay distinct', async () => {
        const nine = await generateProblemMetadata(genderBias(248, '9/10'), 'ro');
        const eleven = await generateProblemMetadata(genderBias(250, '11/12'), 'ro');

        expect(nine.title).toBe('Gender biases shall not pass: Test-time debiasing of… (9/10)');
        expect(eleven.title).toBe('Gender biases shall not pass: Test-time debiasing… (11/12)');
        expect(nine.title.length).toBeLessThanOrEqual(SEO_LIMITS.title.max);
        expect(eleven.title.length).toBeLessThanOrEqual(SEO_LIMITS.title.max);
    });
});

// The fields of GET /competitions/11 and /12 that the metadata reads (production, 2 December 2026).
function localStage(id: number, section: string, sectionEn: string, year = 2026) {
    return {
        id,
        name: `Etapa Locală - Secțiunea Claselor ${section} - Olimpiada Națională de Inteligență Artificială ${year}`,
        nameEn: `Local Stage - ${sectionEn} - National Artificial Intelligence Olympiad ${year}`,
        nameDe: `Lokale Etappe - Sektion Klassen ${section} - Nationale Olympiade für Künstliche Intelligenz ${year}`,
        description: '<h1>Olimpiada Națională de Inteligență Artificială</h1>',
        startTime: `${year}-02-14T08:00:00Z`,
        endTime: `${year}-02-14T14:05:00Z`,
    };
}

function shortCompetition(name: string) {
    return { ...localStage(9, '9-10', 'Grades 9-10 Section'), name, nameEn: name, nameDe: name };
}

describe('competition page title', () => {
    it('uses the Romanian name on Romanian pages', async () => {
        const metadata = await generateCompetitionMetadata(
            localStage(11, '9-10', 'Grades 9-10 Section'),
            'ro',
        );

        expect(metadata.title).toBe('Etapa Locală - Secțiunea Claselor 9-10 - Olimpiada… 2026');
        expect(metadata.openGraph.title).toBe(metadata.title);
    });

    it.each([
        ['en', 'Local Stage - Grades 9-10 Section - National… 2026'],
        ['de', 'Lokale Etappe - Sektion Klassen 9-10 - Nationale… 2026'],
        ['fr', 'Local Stage - Grades 9-10 Section - National… 2026'],
    ])('uses the %s name, or English without one', async (locale, title) => {
        const metadata = await generateCompetitionMetadata(
            localStage(11, '9-10', 'Grades 9-10 Section'),
            locale,
        );

        expect(metadata.title).toBe(title);
    });

    it('keeps the section and the year, so stages stay distinct', async () => {
        const titles = await Promise.all(
            [
                localStage(11, '9-10', 'Grades 9-10 Section'),
                localStage(12, '11-12', 'Classes 11-12 Section'),
                localStage(40, '9-10', 'Grades 9-10 Section', 2027),
            ].map(async (stage) => (await generateCompetitionMetadata(stage, 'ro')).title),
        );

        expect(titles).toEqual([
            'Etapa Locală - Secțiunea Claselor 9-10 - Olimpiada… 2026',
            'Etapa Locală - Secțiunea Claselor 11-12 - Olimpiada… 2026',
            'Etapa Locală - Secțiunea Claselor 9-10 - Olimpiada… 2027',
        ]);
    });

    it('adds the site name to names that leave room for it', async () => {
        const warmup = await generateCompetitionMetadata(
            shortCompetition('ONIA Winter Warmup Challenge 2025'),
            'ro',
        );
        const ioai = await generateCompetitionMetadata(shortCompetition('IOAI 2025'), 'ro');

        expect(warmup.title).toBe('ONIA Winter Warmup Challenge 2025 - MLCompete');
        expect(ioai.title).toBe('IOAI 2025 - MLCompete');
    });
});

describe('fitPageTitle', () => {
    it('drops the suffix before it shortens the name', () => {
        const name = 'Analyse og klassifisering av kundefrafall (11-12)';

        expect(fitPageTitle(name, ' - Vanskelighetsgrad: Vanskelig')).toBe(name);
    });

    it('shortens a name without a grade or year at a word boundary', () => {
        expect(
            fitPageTitle(
                'Język analityczny, którego autorem jest John Wilkins - deterministyczna wyrocznia',
                ' - Trudność: Trudny',
            ),
        ).toBe('Język analityczny, którego autorem jest John Wilkins…');
    });

    it('does not leave a parenthesis open', () => {
        expect(
            fitPageTitle('160 ani Colegiul Național „Unirea” Focșani (ONIA Regional Contest)', ''),
        ).toBe('160 ani Colegiul Național „Unirea” Focșani…');
    });
});
