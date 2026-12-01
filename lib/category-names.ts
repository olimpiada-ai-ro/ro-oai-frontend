/**
 * Problem categories are stored with English names only. Known catalog categories map to
 * translation keys so filters speak the student's language; any other category keeps the
 * name stored by the backend.
 */
export type CategoryNameKey =
    | 'imageClassification'
    | 'textClassification'
    | 'structuredData'
    | 'imageProcessing'
    | 'unsupervisedLearning';

const CATEGORY_NAME_KEYS: Readonly<Record<string, CategoryNameKey>> = {
    'image classification': 'imageClassification',
    'text classification': 'textClassification',
    'ml with structured data': 'structuredData',
    'image processing': 'imageProcessing',
    'unsupervised learning': 'unsupervisedLearning',
};

export function getCategoryNameKey(name: string): CategoryNameKey | null {
    return CATEGORY_NAME_KEYS[name.trim().replace(/\s+/g, ' ').toLowerCase()] ?? null;
}

export function localizeCategoryName(
    name: string,
    translate: (key: CategoryNameKey) => string,
): string {
    const key = getCategoryNameKey(name);
    return key ? translate(key) : name;
}
