import { describe, expect, it } from 'vitest';

import { cutAt, keepOnOneLine, toOneLine, withoutSpaces } from '@/lib/profile-text';

describe('profile texts', () => {
    it('turn each line break into a space while typing, keeping the spaces typed', () => {
        expect(keepOnOneLine('def f():\n    return 1\r\n')).toBe('def f():     return 1  ');
        expect(keepOnOneLine('a\u2028b\u2029c\u0085d\te')).toBe('a b c d e');
        expect(keepOnOneLine('Elevă la Cluj ')).toBe('Elevă la Cluj ');
    });

    it('leave every space out of addresses and usernames', () => {
        expect(withoutSpaces(' https://example.ro/#import numpy as np ')).toBe(
            'https://example.ro/#importnumpyasnp',
        );
        expect(withoutSpaces('ana\u00a0pop\nescu')).toBe('anapopescu');
    });

    it('are saved on one line', () => {
        expect(toOneLine('  Ana \n\n Maria\u00a0 ')).toBe('Ana Maria');
        expect(toOneLine(' \n\t ')).toBe('');
    });

    it('are cut without half an emoji or a trailing space', () => {
        expect(cutAt('abc', 5)).toBe('abc');
        expect(cutAt('ab cd', 3)).toBe('ab');
        expect(cutAt('a🦭b', 2)).toBe('a');
    });
});
