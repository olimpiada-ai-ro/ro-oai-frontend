import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { checkLocaleParity } from '@/scripts/check-locale-parity.mjs';

const dirs: string[] = [];

function localesWith(files: Record<string, unknown>): string {
    const dir = mkdtempSync(join(tmpdir(), 'locale-parity-'));
    dirs.push(dir);
    for (const [name, messages] of Object.entries(files)) {
        writeFileSync(join(dir, `${name}.json`), JSON.stringify(messages));
    }
    return dir;
}

afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

// Q-12: every language has every message, and each one can be shown.
describe('locale parity check', () => {
    it('finds every locale complete and valid', () => {
        const { locales, errors } = checkLocaleParity(join(process.cwd(), 'locales'));

        expect(locales).toBe(30);
        expect(errors).toEqual([]);
    });

    it('reports missing, extra, empty, broken and mismatched messages', () => {
        const dir = localesWith({
            en: {
                greeting: 'Hello {name}',
                count: '{count, plural, one {# problem} other {# problems}}',
                link: 'Read <a>the rules</a>',
                plain: 'Save',
            },
            ro: {
                greeting: 'Salut {nume}',
                count: '{count, plural, one {# problemă}}',
                link: 'Citește <a>regulile',
                extra: 'În plus',
            },
        });

        expect(checkLocaleParity(dir).errors).toEqual([
            'ro: plain: missing',
            'ro: greeting: has {nume}, English has {name}',
            'ro: count: does not parse: MISSING_OTHER_CLAUSE',
            expect.stringMatching(/^ro: link: does not parse/),
            'ro: extra: not in en.json',
        ]);
    });

    it('accepts the plural categories of each language', () => {
        const dir = localesWith({
            en: { count: '{count, plural, one {# day} other {# days}}' },
            ru: { count: '{count, plural, one {# день} few {# дня} many {# дней} other {# дня}}' },
        });

        expect(checkLocaleParity(dir).errors).toEqual([]);
    });
});
