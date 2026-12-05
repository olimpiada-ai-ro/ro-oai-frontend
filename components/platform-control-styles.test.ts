import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import * as styles from '@/components/platform-control-styles';

function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((entry) => {
        const path = join(directory, entry);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
    });
}

describe('shared control class names', () => {
    it('are plain strings', () => {
        for (const [name, value] of Object.entries(styles)) {
            expect(typeof value, name).toBe('string');
            expect(value.length, name).toBeGreaterThan(0);
        }
    });

    it('live in a module server components can read', () => {
        // From a client module a constant reaches a server component as a reference, and
        // the class names silently disappear from the page.
        const source = readFileSync('components/platform-control-styles.ts', 'utf8');
        expect(source).not.toMatch(/^\s*['"]use client['"]/m);
    });

    it('are never taken from the client-only dialog module by a server page', () => {
        const names = Object.keys(styles);
        const offenders = ['app/[locale]/classes', 'app/[locale]/theory']
            .flatMap(sourceFiles)
            .filter((path) => {
                const source = readFileSync(path, 'utf8');
                const imported = /import \{([^}]*)\} from '@\/components\/platform-controls';/.exec(
                    source,
                );
                return imported !== null && names.some((name) => imported[1].includes(name));
            });
        expect(offenders).toEqual([]);
    });
});
