/**
 * Skill tags of problems (task T-28): the kind of task, the data, the technique and the
 * metric type. Mirrors `ProblemSkillTag` in the backend, which returns the constants
 * (`COMPUTER_VISION`); URLs use slugs (`computer-vision`), which the backend accepts too.
 */

export const SKILL_TAG_GROUPS = ['TASK', 'DATA', 'TECHNIQUE', 'METRIC'] as const;

export type SkillTagGroup = (typeof SKILL_TAG_GROUPS)[number];

/** Every tag, in the taxonomy's order. */
export const SKILL_TAGS = [
    'CLASSIFICATION',
    'REGRESSION',
    'CLUSTERING',
    'TABULAR',
    'COMPUTER_VISION',
    'NLP',
    'AUDIO',
    'TIME_SERIES',
    'FEATURE_ENGINEERING',
    'METRIC_ACCURACY',
    'METRIC_F1',
    'METRIC_AUC',
    'METRIC_MAE',
    'METRIC_MSE',
    'METRIC_CLUSTERING',
    'METRIC_IOU',
    'METRIC_CORRELATION',
    'METRIC_CUSTOM',
] as const;

export type SkillTag = (typeof SKILL_TAGS)[number];

const GROUP_OF: Record<SkillTag, SkillTagGroup> = {
    CLASSIFICATION: 'TASK',
    REGRESSION: 'TASK',
    CLUSTERING: 'TASK',
    TABULAR: 'DATA',
    COMPUTER_VISION: 'DATA',
    NLP: 'DATA',
    AUDIO: 'DATA',
    TIME_SERIES: 'DATA',
    FEATURE_ENGINEERING: 'TECHNIQUE',
    METRIC_ACCURACY: 'METRIC',
    METRIC_F1: 'METRIC',
    METRIC_AUC: 'METRIC',
    METRIC_MAE: 'METRIC',
    METRIC_MSE: 'METRIC',
    METRIC_CLUSTERING: 'METRIC',
    METRIC_IOU: 'METRIC',
    METRIC_CORRELATION: 'METRIC',
    METRIC_CUSTOM: 'METRIC',
};

export function skillTagGroup(tag: SkillTag): SkillTagGroup {
    return GROUP_OF[tag];
}

/** The tag as it appears in URLs, such as `computer-vision`. */
export function skillTagSlug(tag: SkillTag): string {
    return tag.toLowerCase().replace(/_/g, '-');
}

/** A constant or a slug, ignoring case; null when it is not a known tag. */
export function parseSkillTag(value: string | null | undefined): SkillTag | null {
    if (!value) return null;
    const normalized = value.trim().toUpperCase().replace(/-/g, '_');
    return SKILL_TAGS.find((tag) => tag === normalized) ?? null;
}

/** Known tags in the taxonomy's order, without duplicates; unknown values are dropped. */
export function parseSkillTags(values: readonly string[]): SkillTag[] {
    const chosen = new Set(values.map(parseSkillTag).filter((tag) => tag !== null));
    return SKILL_TAGS.filter((tag) => chosen.has(tag));
}

/** The tags of one group, in order. */
export function skillTagsOfGroup(group: SkillTagGroup): SkillTag[] {
    return SKILL_TAGS.filter((tag) => GROUP_OF[tag] === group);
}

/**
 * What a problem is about, for a compact card: its task and data tags, then technique,
 * leaving out how it is scored.
 */
export function teachingSkillTags(tags: readonly string[] | null | undefined): SkillTag[] {
    return parseSkillTags(tags ?? []).filter((tag) => GROUP_OF[tag] !== 'METRIC');
}
