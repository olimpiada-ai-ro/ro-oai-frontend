import { describe, expect, it, vi } from 'vitest';

import { getCategoryNameKey, localizeCategoryName } from '@/lib/category-names';

describe('category name localization', () => {
    it.each([
        ['Image Classification', 'imageClassification'],
        ['Text Classification', 'textClassification'],
        ['ML with Structured Data', 'structuredData'],
        ['Image Processing', 'imageProcessing'],
        ['Unsupervised Learning', 'unsupervisedLearning'],
        ['  image   processing ', 'imageProcessing'],
    ])('maps the stored name %s to the %s key', (name, key) => {
        expect(getCategoryNameKey(name)).toBe(key);
    });

    it('translates known categories through the provided translator', () => {
        const translate = vi.fn(() => 'Clasificarea imaginilor');

        expect(localizeCategoryName('Image Classification', translate)).toBe(
            'Clasificarea imaginilor',
        );
        expect(translate).toHaveBeenCalledWith('imageClassification');
    });

    it('keeps the stored name for categories without a translation', () => {
        const translate = vi.fn();

        expect(localizeCategoryName('Reinforcement Learning', translate)).toBe(
            'Reinforcement Learning',
        );
        expect(translate).not.toHaveBeenCalled();
    });
});
