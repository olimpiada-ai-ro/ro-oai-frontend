// Which message namespaces the browser needs, per route (Q-11).
//
// Every page used to send all messages to the browser. Now the locale layout sends the
// namespaces its own client components use (SHARED_NAMESPACES in lib/message-namespaces.ts),
// and each page or nested layout adds the namespaces of its client components with
// withMessages() (lib/page-messages.tsx). This scan reads the import graph from each route
// file: every module a 'use client' file imports, statically or with import(), runs in the
// browser, and its useTranslations('a.b') calls need namespace "a". Server components read
// messages on the server and need nothing in the browser.
//
// usage: node scripts/message-namespaces.mjs   (prints what each route needs)
// lib/message-namespaces.test.ts checks the declared namespaces against this scan.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js', '.mjs'];

// Reads the messages the layout sent only to add a page's own to them.
const MERGES_MESSAGES = new Set(['components/page-messages-provider.tsx']);

function listFiles(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const name of readdirSync(dir)) {
        if (name === 'node_modules' || name.startsWith('.')) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) listFiles(path, out);
        else if (EXTENSIONS.some((extension) => name.endsWith(extension))) out.push(path);
    }
    return out;
}

function parse(path) {
    const text = readFileSync(path, 'utf8');
    const kind = /\.[jt]sx$/.test(path) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
}

const HOOKS_WITH_DEPENDENCIES = new Set([
    'useCallback',
    'useEffect',
    'useImperativeHandle',
    'useInsertionEffect',
    'useLayoutEffect',
    'useMemo',
]);

/** A name being declared, a property name, or an entry in a hook's dependency list. */
function isDeclarationOrDependency(identifier) {
    const parent = identifier.parent;
    if (
        (ts.isVariableDeclaration(parent) ||
            ts.isParameter(parent) ||
            ts.isBindingElement(parent) ||
            ts.isPropertyAssignment(parent) ||
            ts.isFunctionDeclaration(parent)) &&
        parent.name === identifier
    )
        return true;
    if (ts.isPropertyAccessExpression(parent) && parent.name === identifier) return true;
    if (ts.isArrayLiteralExpression(parent) && ts.isCallExpression(parent.parent)) {
        const callee = parent.parent.expression;
        return ts.isIdentifier(callee) && HOOKS_WITH_DEPENDENCIES.has(callee.text);
    }
    return false;
}

/** A key's text up to its first placeholder: t(`difficulty.${level}`) names "difficulty". */
function keyPrefix(node) {
    const text = literalText(node);
    if (text !== null) return text;
    if (node && ts.isTemplateExpression(node) && node.head.text.includes('.'))
        return node.head.text;
    return null;
}

function literalText(node) {
    return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
        ? node.text
        : null;
}

export function scanMessageNamespaces(root) {
    const modules = new Map();

    function resolveImport(from, specifier) {
        let base;
        if (specifier.startsWith('@/')) base = join(root, specifier.slice(2));
        else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
        else return null;
        const candidates = [
            base,
            ...EXTENSIONS.map((extension) => base + extension),
            ...EXTENSIONS.map((extension) => join(base, 'index' + extension)),
        ];
        return candidates.find((path) => existsSync(path) && statSync(path).isFile()) ?? null;
    }

    function analyze(path) {
        if (modules.has(path)) return modules.get(path);
        const source = parse(path);
        const info = { client: false, imports: new Set(), namespaces: new Set(), problems: [] };
        modules.set(path, info);
        const first = source.statements[0];
        info.client = Boolean(
            first &&
                ts.isExpressionStatement(first) &&
                literalText(first.expression) === 'use client',
        );

        // Translators made without a namespace name it in each key: t('problems.title').
        const unscoped = new Set();
        (function visit(node) {
            if (
                (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
                node.moduleSpecifier &&
                !(ts.isImportDeclaration(node) && node.importClause?.isTypeOnly) &&
                !(ts.isExportDeclaration(node) && node.isTypeOnly)
            ) {
                const target = resolveImport(path, literalText(node.moduleSpecifier) ?? '');
                if (target) info.imports.add(target);
            }
            if (ts.isCallExpression(node)) {
                if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
                    const target = resolveImport(path, literalText(node.arguments[0]) ?? '');
                    if (target) info.imports.add(target);
                }
                const name = ts.isIdentifier(node.expression) ? node.expression.text : null;
                if (
                    name === 'useMessages' &&
                    !MERGES_MESSAGES.has(relative(root, path).split(sep).join('/'))
                )
                    info.problems.push('useMessages() reads every namespace');
                if (name === 'useTranslations') {
                    const argument = node.arguments[0];
                    const namespace = literalText(argument);
                    if (namespace !== null) info.namespaces.add(namespace.split('.')[0]);
                    else if (
                        !argument &&
                        ts.isVariableDeclaration(node.parent) &&
                        ts.isIdentifier(node.parent.name)
                    )
                        unscoped.add(node.parent.name.text);
                    else info.problems.push(`useTranslations(${argument?.getText(source) ?? ''})`);
                }
            }
            ts.forEachChild(node, visit);
        })(source);

        if (unscoped.size) {
            (function visit(node) {
                if (
                    ts.isIdentifier(node) &&
                    unscoped.has(node.text) &&
                    !isDeclarationOrDependency(node)
                ) {
                    // t('a.b'), t.rich('a.b'), t.raw('a.b') or t.has('a.b')
                    const member =
                        ts.isPropertyAccessExpression(node.parent) &&
                        node.parent.expression === node;
                    const callee = member ? node.parent : node;
                    const call = callee.parent;
                    const key =
                        ts.isCallExpression(call) && call.expression === callee
                            ? keyPrefix(call.arguments[0])
                            : null;
                    if (key !== null) info.namespaces.add(key.split('.')[0]);
                    else {
                        const { line } = source.getLineAndCharacterOfPosition(
                            node.getStart(source),
                        );
                        info.problems.push(`line ${line + 1}: ${node.text} without a literal key`);
                    }
                }
                ts.forEachChild(node, visit);
            })(source);
        }
        return info;
    }

    /** The namespaces of the modules that run in the browser when this file renders. */
    function needs(entry) {
        const namespaces = new Set();
        const problems = new Set();
        const seen = new Set();
        (function visit(path, inBrowser) {
            const key = `${path}|${inBrowser}`;
            if (seen.has(key)) return;
            seen.add(key);
            const info = analyze(path);
            const browser = inBrowser || info.client;
            if (browser) {
                info.namespaces.forEach((namespace) => namespaces.add(namespace));
                info.problems.forEach((problem) =>
                    problems.add(`${relative(root, path)}: ${problem}`),
                );
            }
            info.imports.forEach((target) => visit(target, browser));
        })(entry, false);
        return { namespaces: [...namespaces].sort(), problems: [...problems].sort() };
    }

    const appDir = join(root, 'app', '[locale]');
    const routeFiles = listFiles(appDir).map((path) => relative(root, path).split(sep).join('/'));
    const isRoot = (file) => dirname(file) === 'app/[locale]';
    const rootEntries = routeFiles.filter(
        (file) =>
            (isRoot(file) && /\/(layout|error|not-found|loading)\.tsx$/.test(file)) ||
            /\/loading\.tsx$/.test(file),
    );
    const routes = routeFiles.filter(
        (file) => /\/page\.tsx$/.test(file) || (/\/layout\.tsx$/.test(file) && !isRoot(file)),
    );

    const shared = new Set();
    const problems = new Set();
    for (const file of rootEntries) {
        const result = needs(join(root, file));
        result.namespaces.forEach((namespace) => shared.add(namespace));
        result.problems.forEach((problem) => problems.add(problem));
    }
    const routeNeeds = {};
    // Client components cannot call withMessages(); the layout above them sends their messages.
    const clientRoutes = [];
    for (const file of routes.sort()) {
        const result = needs(join(root, file));
        routeNeeds[file] = result.namespaces;
        result.problems.forEach((problem) => problems.add(problem));
        if (analyze(join(root, file)).client) clientRoutes.push(file);
    }
    return {
        shared: [...shared].sort(),
        routes: routeNeeds,
        clientRoutes,
        problems: [...problems].sort(),
    };
}

/** The namespaces a route file declares: the first argument of its withMessages() call. */
export function declaredMessageNamespaces(path) {
    const source = parse(path);
    let declared = null;
    (function visit(node) {
        if (
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === 'withMessages'
        ) {
            const list = node.arguments[0];
            declared =
                list && ts.isArrayLiteralExpression(list)
                    ? list.elements.map((element) => literalText(element) ?? '?')
                    : ['?'];
        }
        ts.forEachChild(node, visit);
    })(source);
    return declared;
}

/** The nested layouts above a route file, nearest last. */
export function enclosingLayouts(file, routeFiles) {
    const layouts = [];
    let dir = dirname(file);
    if (file.endsWith('/layout.tsx')) dir = dirname(dir);
    while (dir.startsWith('app/[locale]/')) {
        const layout = `${dir}/layout.tsx`;
        if (routeFiles.includes(layout)) layouts.unshift(layout);
        dir = dirname(dir);
    }
    return layouts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const { shared, routes, problems } = scanMessageNamespaces(root);
    console.log(`shared: ${shared.join(', ')}`);
    for (const [file, namespaces] of Object.entries(routes)) {
        const own = namespaces.filter((namespace) => !shared.includes(namespace));
        if (own.length) console.log(`${file}: ${own.join(', ')}`);
    }
    for (const problem of problems) console.log(`problem: ${problem}`);
}
