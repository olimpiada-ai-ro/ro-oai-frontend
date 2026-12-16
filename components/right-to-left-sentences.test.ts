import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { place, sources as all, visit } from '@/components/__fixtures__/site-sources';

// The social pictures (lib/seo/og) are drawn apart from any page, in its language alone.
const sources = all.filter(({ path }) => !path.startsWith('lib/seo/'));

/*
 * A name somebody gave, still in English or Romanian on the Arabic and Hebrew sites, inside a
 * translated sentence or on a line with a label: no element of its own carries its direction.
 */

type Element = ts.JsxElement | ts.JsxSelfClosingElement;

/** The JSX element a node is printed in, and the attribute it is given to, if any. */
function holder(node: ts.Node): { element: Element; attribute: string | null } | null {
    let attribute: string | null = null;
    for (let at = node.parent; at; at = at.parent) {
        if (ts.isJsxAttribute(at)) attribute = at.name.getText();
        if (ts.isJsxElement(at) || ts.isJsxSelfClosingElement(at))
            return { element: at, attribute };
        if (ts.isFunctionLike(at) && !ts.isArrowFunction(at)) return null;
    }
    return null;
}

const opening = (element: Element) => (ts.isJsxElement(element) ? element.openingElement : element);
const tagOf = (element: Element) => opening(element).tagName.getText();
const hasDirection = (element: Element) =>
    tagOf(element) === 'bdi' ||
    opening(element).attributes.properties.some(
        (attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'dir',
    );

describe('names in the lines of a right-to-left page', () => {
    it('are set apart inside a translated sentence', () => {
        // The placeholders that take a name somebody gave to something: a round, a school, an
        // organizer, a class, a set, a file, a username.
        const named =
            /^(competitionName|competition|institution|institutionName|organizer|filename|title|name|username|module|series)$/;
        // People's own names are letters, and run inside any sentence as they should: so are
        // those InlineUserName hands to its formatName.
        const person = /participantName|displayName|studentName|teacher|author\.name/;
        const byFormatName = (node: ts.Node) => {
            for (let at = node.parent; at; at = at.parent) {
                if (ts.isJsxAttribute(at)) return /^formatNames?$/.test(at.name.getText());
            }
            return false;
        };
        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            visit(tree, (node) => {
                if (!ts.isCallExpression(node)) return;
                if (!/^t\w*$|T$/.test(node.expression.getText())) return;
                const [, values] = node.arguments;
                if (!values || !ts.isObjectLiteralExpression(values)) return;
                const where = holder(node);
                // What is only read aloud has no order on the screen, and the label of a problem
                // link is its aria-label (editorial-opportunities.tsx).
                if (!where || where.attribute?.startsWith('aria-')) return;
                if (where.attribute === 'label' && tagOf(where.element) === 'ProblemLink') return;
                // The browser's own tooltip, on a plain element: here only with a person's name.
                if (where.attribute === 'title' && /^[a-z]/.test(tagOf(where.element))) return;
                for (const value of values.properties) {
                    const key = value.name?.getText() ?? '';
                    if (!named.test(key)) continue;
                    const given = ts.isPropertyAssignment(value)
                        ? value.initializer.getText()
                        : key;
                    if (/^(isolated|t\w*)\(|^['"`\d]/.test(given)) continue;
                    seen += 1;
                    if (!person.test(given) && !byFormatName(node)) {
                        found.push(`${place(path, value)} ${key}: ${given}`);
                    }
                }
            });
        }
        expect(seen).toBeGreaterThan(3);
        // Write isolated(name, page), from lib/text-direction.ts.
        expect(found).toEqual([]);
    });

    it('wrap on a line cut to one, where a label stands before them', () => {
        // Such a line ends on the left there, and a name written left to right would lose its
        // beginning instead of its end.
        const translated = /^\{(t\w*\(|\w*[lL]abel\})/;
        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            visit(tree, (node) => {
                if (!ts.isJsxElement(node)) return;
                const classes = node.openingElement.attributes.properties.find(
                    (attribute) =>
                        ts.isJsxAttribute(attribute) && attribute.name.getText() === 'className',
                );
                if (!classes || !/\btruncate\b/.test(classes.getText())) return;
                const pieces = node.children.filter(
                    (child) => !(ts.isJsxText(child) && /^[\s:]*$/.test(child.text)),
                );
                const label = pieces.some((piece) => translated.test(piece.getText()));
                const name = pieces.some(
                    (piece) =>
                        !translated.test(piece.getText()) &&
                        !/^\{(format\.|['"]\s*['"]\})/.test(piece.getText()),
                );
                if (!label || !name) return;
                seen += 1;
                if (!/rtl:whitespace-normal/.test(classes.getText()) && !hasDirection(node)) {
                    found.push(place(path, node));
                }
            });
        }
        expect(seen).toBeGreaterThanOrEqual(4);
        // Add rtl:whitespace-normal.
        expect(found).toEqual([]);
    });

    it('carry their own direction after an @', () => {
        // "@ana" in a right-to-left line is "ana@".
        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            visit(tree, (node) => {
                const siblings =
                    node.parent && ts.isJsxElement(node.parent) ? [...node.parent.children] : [];
                const next = siblings[siblings.indexOf(node as ts.JsxChild) + 1];
                const at =
                    (ts.isJsxText(node) &&
                        /@\s*$/.test(node.text) &&
                        next !== undefined &&
                        ts.isJsxExpression(next)) ||
                    (ts.isTemplateHead(node) && node.text.endsWith('@'));
                if (!at) return;
                seen += 1;
                // The element it is printed in, or the one around that, sets its direction.
                const first = holder(node);
                const second = first && holder(first.element);
                if (![first, second].some((one) => one && hasDirection(one.element))) {
                    found.push(place(path, node));
                }
            });
        }
        expect(seen).toBeGreaterThanOrEqual(6);
        // Give the element dir="auto", or put a <bdi> around it.
        expect(found).toEqual([]);
    });
});

/** What a value can be when it is shown: both sides of `a || b` and `a ? b : c`, one of `a && b`. */
function shownBy(value: ts.Expression): ts.Expression[] {
    if (ts.isParenthesizedExpression(value)) return shownBy(value.expression);
    if (ts.isConditionalExpression(value)) {
        return [...shownBy(value.whenTrue), ...shownBy(value.whenFalse)];
    }
    if (ts.isBinaryExpression(value)) {
        const { left, operatorToken, right } = value;
        if (operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return shownBy(right);
        return [...shownBy(left), ...shownBy(right)];
    }
    return [value];
}

/**
 * Finds out, for the code of one file, whether a value holds words of the server: the `message` of
 * an error or of an answer, also when a constant, a function or a state of this file passes it on.
 */
function readerOf(tree: ts.Node) {
    const origins = new Map<string, ts.Node[]>();
    const add = (name: string, origin: ts.Node) =>
        origins.set(name, [...(origins.get(name) ?? []), origin]);
    const states = new Map<string, string>();
    visit(tree, (node) => {
        if (ts.isFunctionDeclaration(node) && node.name) add(node.name.text, node);
        if (!ts.isVariableDeclaration(node) || !node.initializer) return;
        if (ts.isIdentifier(node.name)) add(node.name.text, node.initializer);
        // const [error, setError] = useState(…)
        if (!ts.isArrayBindingPattern(node.name)) return;
        const [state, setState] = node.name.elements.map((element) => element.getText());
        if (setState) states.set(setState, state);
    });
    visit(tree, (node) => {
        const state = ts.isCallExpression(node) && states.get(node.expression.getText());
        if (state) node.arguments.forEach((argument) => add(state, argument));
    });
    return function isOfServer(value: ts.Node, asked = new Set<string>()): boolean {
        // A piece of the page is no text: what stands in it is looked at where it stands.
        if (ts.isJsxElement(value) || ts.isJsxSelfClosingElement(value)) return false;
        if (ts.isPropertyAccessExpression(value)) {
            if (/^(message|publicErrorMessage)$/.test(value.name.text)) {
                // A state that is set to { message: t('…') } holds words of the page.
                const holds = origins.get(value.expression.getText()) ?? [];
                return !holds.some(ts.isObjectLiteralExpression);
            }
        }
        if (ts.isIdentifier(value) && !asked.has(value.text)) {
            asked.add(value.text);
            return (origins.get(value.text) ?? []).some((origin) => isOfServer(origin, asked));
        }
        return value.forEachChild((child) => isOfServer(child, asked) || undefined) ?? false;
    };
}

describe("the server's errors, in English on every site", () => {
    it('run in their own direction wherever they are shown', () => {
        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            const isOfServer = readerOf(tree);
            const check = (value: ts.Expression, apart: boolean) => {
                if (!isOfServer(value)) return;
                seen += 1;
                if (!apart) found.push(place(path, value));
            };
            visit(tree, (node) => {
                // In a pop-up: toast.error(…, { description: … }). What is given to toast({ … })
                // is shown by components/ui/toaster.tsx.
                if (ts.isCallExpression(node) && /^toast\.\w+$/.test(node.expression.getText())) {
                    for (const argument of node.arguments) {
                        const texts = ts.isObjectLiteralExpression(argument)
                            ? argument.properties
                                  .filter(ts.isPropertyAssignment)
                                  .map((property) => property.initializer)
                            : [argument];
                        for (const text of texts.flatMap(shownBy)) check(text, false);
                    }
                }
                if (!ts.isJsxExpression(node) || !node.expression) return;
                const texts = shownBy(node.expression).filter(
                    (text) => ts.isIdentifier(text) || ts.isPropertyAccessExpression(text),
                );
                // Under the title of an empty state. A component that takes an `error` shows it
                // itself: components/server-texts.direction.test.tsx draws those.
                if (ts.isJsxAttribute(node.parent)) {
                    if (!/^(title|description)$/.test(node.parent.name.getText())) return;
                    for (const text of texts) check(text, false);
                    return;
                }
                // On the page. Code runs from left to right on every one (app/globals.css).
                const element = holder(node)?.element;
                const apart =
                    !!element &&
                    (/^(OwnDirection|pre)$/.test(tagOf(element)) || hasDirection(element));
                for (const text of texts) check(text, apart);
            });
        }
        expect(seen).toBeGreaterThan(25);
        // Put the text into <OwnDirection>, from components/own-direction.tsx.
        expect(found).toEqual([]);
    });
});
