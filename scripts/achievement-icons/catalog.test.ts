import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../../locales/en.json';

// The IOAI titles come directly from the API, rather than the translated catalog.
const filenames = [
    ...Object.keys(en.achievements.names).map((code) => code.toLowerCase().replaceAll('_', '-')),
    'ioai-2026-gold',
    'ioai-2026-silver',
    'ioai-2026-bronze',
];

describe('Achievement artwork catalog', () => {
    it('matches the source drawings in every included frontend', () => {
        execFileSync(process.execPath, ['scripts/achievement-icons/build.mjs', '--check']);
    });

    it('ships a unique, self-contained vector illustration for each built-in award', () => {
        const artwork = new Set<string>();
        for (const filename of filenames) {
            const source = readFileSync(`public/achievements/${filename}.svg`, 'utf8');
            const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
            expect(doc.documentElement.tagName.toLowerCase()).toBe('svg');
            expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 128 128');
            expect(source).not.toMatch(
                /<(?:text|image|script|foreignObject)\b|\bhref=|\bon\w+=|url\((?!#)/i,
            );
            expect(source).not.toMatch(/NaN|undefined/);
            expect(artwork.has(source), filename).toBe(false);
            artwork.add(source);
        }
    });
});
