import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';

function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((entry) => {
        const path = join(directory, entry);
        if (statSync(path).isDirectory()) return entry === '__fixtures__' ? [] : sourceFiles(path);
        return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
    });
}

/** The site's own code, read with TypeScript's parser: tests read it for rules of their own. */
export const sources = ['app', 'components', 'hooks', 'lib'].flatMap(sourceFiles).map((path) => ({
    path,
    tree: ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true),
}));

export function visit(node: ts.Node, see: (node: ts.Node) => void) {
    see(node);
    node.forEachChild((child) => visit(child, see));
}

/** `components/footer.tsx:83` */
export function place(path: string, node: ts.Node) {
    const tree = node.getSourceFile();
    return `${path}:${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}`;
}
