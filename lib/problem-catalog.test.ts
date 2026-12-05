import { describe, expect, it } from 'vitest';

import {
    parseProblemSort,
    parseProblemSources,
    parseProblemStatusFilter,
    splitTypicalMinutes,
} from '@/lib/problem-catalog';

describe('catalog parameters (task T-08)', () => {
    it('keeps only known statuses and orders', () => {
        expect(parseProblemStatusFilter('improvable')).toBe('improvable');
        expect(parseProblemStatusFilter('SOLVED')).toBeNull();
        expect(parseProblemStatusFilter(undefined)).toBeNull();
        expect(parseProblemSort('mostSolved')).toBe('mostSolved');
        expect(parseProblemSort('popular')).toBeNull();
    });

    it('keeps known sources once, in display order', () => {
        expect(parseProblemSources(['IOAI', 'ONIA_LOCAL', 'IOAI', 'MOON'])).toEqual([
            'ONIA_LOCAL',
            'IOAI',
        ]);
        expect(parseProblemSources([])).toEqual([]);
    });
});

describe('typical solve time (task T-09)', () => {
    it('shows minutes below an hour', () => {
        expect(splitTypicalMinutes(0.4)).toEqual({ hours: 0, minutes: 1 });
        expect(splitTypicalMinutes(35.4)).toEqual({ hours: 0, minutes: 35 });
        expect(splitTypicalMinutes(59)).toEqual({ hours: 0, minutes: 59 });
    });

    it('rounds longer times to 5 minutes', () => {
        expect(splitTypicalMinutes(60)).toEqual({ hours: 1, minutes: 0 });
        expect(splitTypicalMinutes(131)).toEqual({ hours: 2, minutes: 10 });
        expect(splitTypicalMinutes(178)).toEqual({ hours: 3, minutes: 0 });
    });
});
