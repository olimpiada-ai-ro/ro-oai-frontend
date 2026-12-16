// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Dialogs, menus and tooltips are drawn outside `.platform-page-shell`, and the `--platform-*`
 * colours exist only there and inside `.platform-overlay-surface` (`app/globals.css`). One that
 * uses them without bringing them has no background: the page shows through its text.
 */
const WINDOW = /^(?:AlertDialog|Dialog|DropdownMenu|Popover|Select|Sheet|Tooltip)Content$/;
const BRINGS_COLOURS = /platform-overlay-surface|\[--platform-paper:/;

function sourceFiles(directory: string): string[] {
    return readdirSync(directory, { recursive: true, encoding: 'utf8' })
        .filter((path) => path.endsWith('.tsx') && !path.endsWith('.test.tsx'))
        .map((path) => join(directory, path));
}

function each(node: ts.Node, visit: (node: ts.Node) => void) {
    visit(node);
    ts.forEachChild(node, (child) => each(child, visit));
}

/** The windows of a file, each with the source of its classes and of all it holds. */
function windowsOf(path: string) {
    const source = readFileSync(path, 'utf8');
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
    const constants = new Map<string, string>();
    const windows: { at: string; classes: string; all: string }[] = [];

    each(file, (node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
            constants.set(node.name.text, node.initializer.getText());
    });
    /** A piece of the source and the constants of the file that it names. */
    const textOf = (node?: ts.Node) => {
        const texts = [node?.getText() ?? ''];
        if (node)
            each(node, (child) => {
                if (ts.isIdentifier(child)) texts.push(constants.get(child.text) ?? '');
            });
        return texts.join(' ');
    };
    each(file, (node) => {
        const tag = ts.isJsxElement(node)
            ? node.openingElement
            : ts.isJsxSelfClosingElement(node)
              ? node
              : null;
        if (!tag || !WINDOW.test(tag.tagName.getText())) return;
        const className = tag.attributes.properties.find(
            (attribute) => attribute.name?.getText() === 'className',
        );
        const { line } = file.getLineAndCharacterOfPosition(node.getStart());
        windows.push({
            at: `${path}:${line + 1}`,
            classes: textOf(className),
            all: textOf(node),
        });
    });
    return windows;
}

describe('a window drawn outside the page', () => {
    const windows = ['app', 'components'].flatMap(sourceFiles).flatMap(windowsOf);

    it('is found in the source', () => {
        expect(windows.filter(({ classes }) => BRINGS_COLOURS.test(classes))).not.toEqual([]);
    });

    it('brings the platform colours when it or something in it uses them', () => {
        const without = windows
            .filter(
                ({ all, classes }) => all.includes('--platform-') && !BRINGS_COLOURS.test(classes),
            )
            .map(({ at }) => at);
        expect(without).toEqual([]);
    });
});

/**
 * Three components bring a copy of the colours in their classes instead. A copy has to hold
 * every colour that its file uses, with the value of the shared class: a colour that is not
 * there leaves its text in the colour around it, and its focus ring undrawn.
 */
describe('a copy of the platform colours', () => {
    const css = readFileSync('app/globals.css', 'utf8');
    const shared = (selector: string) => {
        const at = css.indexOf(`\n${selector} {`);
        return Object.fromEntries(
            [...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
                ([, name, value]) => [name, value],
            ),
        );
    };
    const light = shared('.platform-overlay-surface');
    const dark = { ...light, ...shared('.dark .platform-overlay-surface') };
    const value = (colours: Record<string, string>, name: string): string => {
        const reference = /^var\(--([\w-]+)\)$/.exec(colours[name]);
        return reference ? value(colours, reference[1]) : colours[name];
    };

    const copies = ['app', 'components']
        .flatMap(sourceFiles)
        .filter((path) => readFileSync(path, 'utf8').includes('[--platform-paper:'));

    it('is found in the source', () => {
        expect(copies).not.toEqual([]);
    });

    it.each(copies)('in %s holds each colour the file uses, as it is shared', (path) => {
        const source = readFileSync(path, 'utf8');
        const brought = { light: new Map<string, string>(), dark: new Map<string, string>() };
        for (const [, prefix, name, copied] of source.matchAll(
            /(?<=[\s'"`])(dark:)?\[--(platform-[\w-]+):([^\s\]]+)\]/g,
        ))
            brought[prefix ? 'dark' : 'light'].set(name, copied.replaceAll('_', ' '));
        const used = new Set(
            [...source.matchAll(/var\(--(platform-[\w-]+)/g)].map(([, name]) => name),
        );
        for (const name of used) {
            expect(brought.light.get(name), `--${name}`).toBe(value(light, name));
            expect(brought.dark.get(name) ?? brought.light.get(name), `--${name} in dark`).toBe(
                value(dark, name),
            );
        }
    });
});
