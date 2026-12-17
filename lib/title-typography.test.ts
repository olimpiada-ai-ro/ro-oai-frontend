import { describe, expect, it } from 'vitest';

import { estimateTitleEm, measureTitle, splitTitleUnits } from '@/lib/title-typography';

const texts = (title: string) => splitTitleUnits(title).map((unit) => unit.text);

describe('splitTitleUnits', () => {
    it('never lets a word break at its hyphen', () => {
        // Reported on 8 Dec 2026: the home page read "Pregătește-" / "te pentru".
        expect(splitTitleUnits('Pregătește-te pentru ONIA 2027')).toEqual([
            { text: 'Pregătește-te', nowrap: true },
            { text: 'pentru', nowrap: false },
            { text: 'ONIA 2027', nowrap: true },
        ]);
    });

    it('keeps a number with the word before it', () => {
        // Reported on 9 Dec 2026: the competition page read "ONIA Winter-" / "Warmup #1".
        expect(splitTitleUnits('ONIA Winter-Warmup #1')).toEqual([
            { text: 'ONIA', nowrap: false },
            { text: 'Winter-Warmup #1', nowrap: true },
        ]);
        expect(texts('Etapa 2 a concursului')).toEqual(['Etapa 2', 'a', 'concursului']);
        expect(texts('Problema 12. Regresie')).toEqual(['Problema 12.', 'Regresie']);
    });

    it('never opens a line with a dash', () => {
        expect(texts('IOAI 2026 — Individual Contest — Ziua 1 · Antrenament')).toEqual([
            'IOAI 2026 —',
            'Individual',
            'Contest —',
            'Ziua 1 ·',
            'Antrenament',
        ]);
    });

    it('leaves a plain title as words that may wrap anywhere between them', () => {
        const units = splitTitleUnits('Clasificarea stărilor echipamentelor');

        expect(units.map((unit) => unit.text)).toEqual([
            'Clasificarea',
            'stărilor',
            'echipamentelor',
        ]);
        expect(units.every((unit) => !unit.nowrap)).toBe(true);
    });

    it('treats the non-breaking and the typographic hyphen like the plain one', () => {
        for (const hyphen of [0x2010, 0x2011].map((code) => String.fromCharCode(code))) {
            expect(splitTitleUnits(`K${hyphen}Means clustering`)[0]).toEqual({
                text: `K${hyphen}Means`,
                nowrap: true,
            });
        }
    });

    it('does not let a row of numbers grow into one unbreakable piece', () => {
        expect(texts('Runda 1 2 3 4')).toEqual(['Runda 1 2', '3 4']);
    });

    it('tolerates extra spaces and an empty title', () => {
        expect(texts('  ONIA   2027  ')).toEqual(['ONIA 2027']);
        expect(splitTitleUnits('')).toEqual([]);
        expect(splitTitleUnits('   ')).toEqual([]);
    });

    it('keeps the title readable as it was written', () => {
        const title = 'IOAI 2026 — Individual Contest — Ziua 1 · Antrenament';

        expect(texts(title).join(' ')).toBe(title);
    });
});

describe('estimateTitleEm', () => {
    // Widths measured in Chrome in the display face, with the hero's letter spacing.
    const measured: Array<[string, number]> = [
        ['Pregătește-te', 7.871],
        ['Gatavojieties', 7.563],
        ['Préparez-vous', 8.151],
        ['Pasiruoškite', 7.076],
        ['Valmistaudu', 7.242],
        ['olümpiaadiks', 7.627],
        ['Przygotuj', 5.449],
        ['Prepárate', 5.774],
        ['ONIA 2027', 6.167],
        ['pentru', 3.834],
    ];

    it.each(measured)('never falls short of the real width of "%s"', (text, real) => {
        const estimate = estimateTitleEm(text, -0.065);

        // Too small an estimate would let the piece overflow its column.
        expect(estimate).toBeGreaterThanOrEqual(real);
        // Too large a one would shrink the title for nothing.
        expect(estimate).toBeLessThanOrEqual(real * 1.05);
    });

    it('measures a whole competition name', () => {
        // 764px wide at 54.95px in the page title, whose letter spacing is -0.055em.
        const estimate = estimateTitleEm('ONIA Winter-Warmup #1', -0.055);

        expect(estimate).toBeGreaterThanOrEqual(13.9);
        expect(estimate).toBeLessThanOrEqual(13.9 * 1.05);
    });

    it('counts a letter with a diacritic as wide as its base letter', () => {
        expect(estimateTitleEm('ășț')).toBeCloseTo(estimateTitleEm('ast'), 5);
        // A mark above a thin letter needs more room than the letter.
        expect(estimateTitleEm('î')).toBeGreaterThan(estimateTitleEm('i'));
    });

    it('gives scripts outside its table a width instead of none', () => {
        expect(estimateTitleEm('备战')).toBeGreaterThan(2);
        expect(estimateTitleEm('Ωμέγα')).toBeGreaterThan(3.5);
        expect(estimateTitleEm('')).toBe(0);
    });

    it('never returns a negative width, whatever the letter spacing', () => {
        expect(estimateTitleEm('ill', -1)).toBe(0);
    });
});

describe('measureTitle', () => {
    it('reports the widest piece that must stay whole', () => {
        const measure = measureTitle('Pregătește-te pentru ONIA 2027', -0.065);

        expect(measure.unitEm).toBeCloseTo(estimateTitleEm('Pregătește-te', -0.065), 1);
        expect(measure.lineEm).toBeGreaterThan(measure.unitEm);
    });

    it('rounds its widths for a style attribute', () => {
        const { unitEm, lineEm } = measureTitle('ONIA Winter-Warmup #1', -0.055);

        expect(String(unitEm)).toMatch(/^\d+(\.\d{1,2})?$/);
        expect(String(lineEm)).toMatch(/^\d+(\.\d{1,2})?$/);
    });

    it('handles an empty title', () => {
        expect(measureTitle('')).toEqual({ units: [], lineEm: 0, unitEm: 0 });
    });
});
