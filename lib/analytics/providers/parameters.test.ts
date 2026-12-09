import { describe, expect, it } from 'vitest';

import { toParameterName, toParameterValue, toParameters } from './parameters';

describe('toParameterName', () => {
    it('writes every name in snake_case', () => {
        expect(toParameterName('problemId')).toBe('problem_id');
        expect(toParameterName('isAuthenticated')).toBe('is_authenticated');
        expect(toParameterName('page_template')).toBe('page_template');
        expect(toParameterName('skill-tags')).toBe('skill_tags');
        expect(toParameterName('UserId')).toBe('user_id');
    });

    it('keeps to the 40 characters Google Analytics allows', () => {
        expect(toParameterName('a'.repeat(60))).toHaveLength(40);
    });
});

describe('toParameterValue', () => {
    it('keeps texts, numbers and booleans, and cuts a text at 100 characters', () => {
        expect(toParameterValue('ușor')).toBe('ușor');
        expect(toParameterValue(86.25)).toBe(86.25);
        expect(toParameterValue(0)).toBe(0);
        expect(toParameterValue(false)).toBe(false);
        expect(toParameterValue('x'.repeat(250))).toHaveLength(100);
    });

    it('leaves out what has no value', () => {
        expect(toParameterValue(undefined)).toBeUndefined();
        expect(toParameterValue(null)).toBeUndefined();
        expect(toParameterValue(Number.NaN)).toBeUndefined();
        expect(toParameterValue(Number.POSITIVE_INFINITY)).toBeUndefined();
    });

    it('joins a list with commas and writes a date in ISO form', () => {
        expect(toParameterValue(['computer-vision', 'classification'])).toBe(
            'computer-vision,classification',
        );
        expect(toParameterValue([1, null, 3])).toBe('1,3');
        expect(toParameterValue(new Date('2026-12-09T10:00:00Z'))).toBe('2026-12-09T10:00:00.000Z');
        expect(toParameterValue({ a: 1 })).toBe('{"a":1}');
    });
});

describe('toParameters', () => {
    it('converts names and values and leaves the timestamp out', () => {
        expect(
            toParameters({
                problemId: '77',
                problemDifficulty: 'EASY',
                hasSourceFile: true,
                competitionId: undefined,
                timestamp: '2026-12-09T10:00:00.000Z',
            }),
        ).toEqual({ problem_id: '77', problem_difficulty: 'EASY', has_source_file: true });
    });
});
