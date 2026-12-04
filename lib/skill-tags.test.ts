import { describe, expect, it } from 'vitest';

import {
    SKILL_TAGS,
    parseSkillTag,
    parseSkillTags,
    skillTagGroup,
    skillTagSlug,
    skillTagsOfGroup,
    teachingSkillTags,
} from '@/lib/skill-tags';

describe('skill tags (T-28)', () => {
    it('reads constants and slugs, ignoring case', () => {
        expect(parseSkillTag('COMPUTER_VISION')).toBe('COMPUTER_VISION');
        expect(parseSkillTag('computer-vision')).toBe('COMPUTER_VISION');
        expect(parseSkillTag(' Metric-F1 ')).toBe('METRIC_F1');
        expect(parseSkillTag('astrology')).toBeNull();
        expect(parseSkillTag('')).toBeNull();
    });

    it('keeps known tags once, in the taxonomy order', () => {
        expect(parseSkillTags(['nlp', 'classification', 'NLP', 'nope'])).toEqual([
            'CLASSIFICATION',
            'NLP',
        ]);
    });

    it('round-trips every tag through its slug', () => {
        for (const tag of SKILL_TAGS) {
            expect(parseSkillTag(skillTagSlug(tag))).toBe(tag);
        }
        expect(skillTagSlug('TIME_SERIES')).toBe('time-series');
    });

    it('groups tags and leaves metrics out of what a problem teaches', () => {
        expect(skillTagGroup('AUDIO')).toBe('DATA');
        expect(skillTagsOfGroup('TASK')).toEqual(['CLASSIFICATION', 'REGRESSION', 'CLUSTERING']);
        expect(teachingSkillTags(['METRIC_F1', 'NLP', 'CLASSIFICATION'])).toEqual([
            'CLASSIFICATION',
            'NLP',
        ]);
        expect(teachingSkillTags(undefined)).toEqual([]);
    });
});
