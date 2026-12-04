import { describe, expect, it } from 'vitest';

import {
    isPathModuleSlug,
    localizePath,
    localizedTitle,
    nextStepHref,
    progressPercent,
    startOptions,
    type PathNextStep,
} from '@/lib/onia-path';

const step = (overrides: Partial<PathNextStep>): PathNextStep => ({
    moduleSlug: 'concepte-ia',
    moduleTitle: 'Concepte de bază în IA',
    moduleTitleEn: 'AI fundamentals',
    kind: 'LESSON',
    title: 'Eroarea absolută medie',
    titleEn: 'Mean absolute error',
    url: 'https://ai-academia.ro/cursuri/evaluare/lectii/mae',
    problemId: null,
    competitionId: null,
    ...overrides,
});

describe('ONIA Path helpers (T-10)', () => {
    it('offers one start per first week of a module', () => {
        const options = startOptions([
            { slug: 'a', position: 1, title: 'A', titleEn: null, weekFrom: 1 },
            { slug: 'b', position: 2, title: 'B', titleEn: 'B en', weekFrom: 4 },
            { slug: 'c', position: 3, title: 'C', titleEn: null, weekFrom: 4 },
        ]);
        expect(options.map((option) => option.week)).toEqual([1, 4]);
        expect(options[1]).toMatchObject({ slug: 'b', position: 2 });
    });

    it('links each kind of next step to its place', () => {
        expect(nextStepHref(step({}))).toEqual({
            href: 'https://ai-academia.ro/cursuri/evaluare/lectii/mae',
            external: true,
        });
        expect(nextStepHref(step({ kind: 'PROBLEM', url: null, problemId: 21 }))).toEqual({
            href: '/problems/21',
            external: false,
        });
        expect(nextStepHref(step({ kind: 'CHECKPOINT', url: null, competitionId: 7 }))).toEqual({
            href: '/roadmap/modules/concepte-ia#checkpoint',
            external: false,
        });
    });

    it('shows Romanian on Romanian pages and English elsewhere, with a fallback', () => {
        const module = {
            title: 'Fundamente',
            titleEn: 'Foundations',
            summary: 'Rezumat',
            summaryEn: null,
        };
        expect(localizePath(module, 'ro')).toEqual({ title: 'Fundamente', summary: 'Rezumat' });
        expect(localizePath(module, 'de')).toEqual({ title: 'Foundations', summary: 'Rezumat' });
        expect(localizedTitle({ title: 'Lecție', titleEn: null }, 'en')).toBe('Lecție');
        expect(localizedTitle({ title: null, titleEn: null }, 'ro')).toBeNull();
    });

    it('computes progress and checks module slugs', () => {
        expect(progressPercent({ done: 1, total: 3 })).toBe(33);
        expect(progressPercent({ done: 0, total: 0 })).toBe(0);
        expect(isPathModuleSlug('modele-ml')).toBe(true);
        expect(isPathModuleSlug('../admin')).toBe(false);
    });
});
