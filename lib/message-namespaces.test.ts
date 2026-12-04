import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { SHARED_NAMESPACES } from '@/lib/message-namespaces';
import en from '@/locales/en.json';
import {
    declaredMessageNamespaces,
    enclosingLayouts,
    scanMessageNamespaces,
} from '@/scripts/message-namespaces.mjs';

// Vitest runs from the project's root.
const root = process.cwd();
const scan = scanMessageNamespaces(root);

// The browser gets only the message namespaces its components use (Q-11): a namespace left
// out shows keys instead of text, and one left in is sent with every page for nothing.
describe('message namespaces sent to the browser (Q-11)', () => {
    it('finds the namespace of every message the browser translates', () => {
        expect(scan.problems).toEqual([]);
    });

    it('sends with every page what the locale layout and its error pages use', () => {
        expect([...SHARED_NAMESPACES].sort()).toEqual(scan.shared);
    });

    it('adds to each page and nested layout what its client components use', () => {
        const files = Object.keys(scan.routes);
        const clientRoutes = new Set<string>(scan.clientRoutes);
        const layoutsAbove = (file: string): string[] => enclosingLayouts(file, files);
        const inheritedBy = (file: string) =>
            new Set<string>([
                ...SHARED_NAMESPACES,
                ...layoutsAbove(file).flatMap(
                    (layout) => declaredMessageNamespaces(join(root, layout)) ?? [],
                ),
            ]);
        const mismatches: string[] = [];
        for (const [file, needs] of Object.entries(scan.routes)) {
            const inherited = inheritedBy(file);
            let expected = (needs as string[]).filter((namespace) => !inherited.has(namespace));
            if (clientRoutes.has(file)) {
                // A client page cannot call withMessages(): the layout above it sends them.
                if (expected.length) {
                    mismatches.push(
                        `${file}: a client component; add ${JSON.stringify(expected)} to the withMessages() of its layout`,
                    );
                }
                continue;
            }
            if (file.endsWith('/layout.tsx')) {
                // A layout also sends what the client pages right below it need.
                for (const [page, pageNeeds] of Object.entries(scan.routes)) {
                    if (clientRoutes.has(page) && layoutsAbove(page).at(-1) === file) {
                        expected.push(...(pageNeeds as string[]));
                    }
                }
                expected = [...new Set(expected)]
                    .filter((namespace) => !inherited.has(namespace))
                    .sort();
            }
            const declared = declaredMessageNamespaces(join(root, file));
            const actual = declared ? [...declared].sort() : [];
            if (JSON.stringify(actual) !== JSON.stringify(expected)) {
                mismatches.push(
                    `${file}: needs ${expected.length ? `withMessages(${JSON.stringify(expected)}, …)` : 'no withMessages()'}` +
                        `, has ${declared ? JSON.stringify(actual) : 'none'}`,
                );
            }
        }
        expect(mismatches).toEqual([]);
    });

    it('names only namespaces of the message files', () => {
        const used = new Set([...scan.shared, ...Object.values(scan.routes).flat()]);
        expect([...used].filter((namespace) => !(namespace in en))).toEqual([]);
    });
});
