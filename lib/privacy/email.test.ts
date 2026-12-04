import { describe, expect, it } from 'vitest';

import {
    NEUTRAL_AUTHOR_NAME,
    isValidContactEmail,
    looksLikeEmail,
    safeNamePart,
    withoutEmail,
} from '@/lib/privacy/email';

describe('email privacy helpers', () => {
    it('treats any value with @ as an email', () => {
        expect(looksLikeEmail('ana@example.com')).toBe(true);
        expect(looksLikeEmail('ana-pop')).toBe(false);
        expect(looksLikeEmail(null)).toBe(false);
        expect(safeNamePart('ana@example.com')).toBe('');
        expect(safeNamePart('Ana')).toBe('Ana');
    });

    it('removes email-shaped words from author lines', () => {
        expect(withoutEmail('ana@example.com MLCompete', NEUTRAL_AUTHOR_NAME)).toBe('MLCompete');
        expect(withoutEmail('Ana Pop, ion@example.com, Ion Ionescu')).toBe('Ana Pop, Ion Ionescu');
        expect(withoutEmail('Ana Pop <ana@example.com>')).toBe('Ana Pop');
        expect(withoutEmail('ana@example.com', NEUTRAL_AUTHOR_NAME)).toBe(NEUTRAL_AUTHOR_NAME);
        expect(withoutEmail('Ana Pop')).toBe('Ana Pop');
    });

    it('validates the contact address a user wants to show', () => {
        expect(isValidContactEmail(' contact@example.org ')).toBe(true);
        expect(isValidContactEmail('contact@example')).toBe(false);
        expect(isValidContactEmail('two words@example.org')).toBe(false);
        expect(isValidContactEmail(`${'a'.repeat(64)}@${'b'.repeat(190)}.ro`)).toBe(false);
        expect(isValidContactEmail('')).toBe(false);
    });
});
