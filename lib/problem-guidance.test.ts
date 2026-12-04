import { describe, expect, it } from 'vitest';

import { hasEditorialContent, hintHtml, isSolvingScore } from '@/lib/problem-guidance';

describe('problem guidance helpers (T-18, T-19)', () => {
    it('shows the Romanian hint on Romanian pages and English elsewhere when present', () => {
        const hint = { position: 1, html: '<p>Indiciu</p>', htmlEn: '<p>Hint</p>' };
        expect(hintHtml(hint, 'ro')).toBe('<p>Indiciu</p>');
        expect(hintHtml(hint, 'en')).toBe('<p>Hint</p>');
        expect(hintHtml({ ...hint, htmlEn: null }, 'fr')).toBe('<p>Indiciu</p>');
    });

    it('treats the full 100 points as a solve', () => {
        expect(isSolvingScore(100)).toBe(true);
        expect(isSolvingScore(99.99)).toBe(false);
        expect(isSolvingScore(null)).toBe(false);
    });

    it('knows when the editorial block has something', () => {
        expect(hasEditorialContent(null)).toBe(false);
        expect(
            hasEditorialContent({
                hasOfficial: false,
                communityCount: 0,
                lock: null,
                official: null,
            }),
        ).toBe(false);
        expect(
            hasEditorialContent({
                hasOfficial: false,
                communityCount: 2,
                lock: 'ATTEMPT_FIRST',
                official: null,
            }),
        ).toBe(true);
    });
});
