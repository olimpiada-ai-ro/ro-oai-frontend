import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import en from '@/locales/en.json';

/*
 * What the API sends is in no reader's language: a score has a point (92.5), a country its
 * English name. These rules read the site's code for a place that prints either as it came.
 */

const sources = ['app', 'components'].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
        .map((file) => join(folder, file)),
);

/** The texts of the site by their full key. */
const texts = new Map<string, string>();
(function collect(value: unknown, key: string) {
    if (typeof value === 'string') texts.set(key, value);
    else for (const [name, inner] of Object.entries(value ?? {})) collect(inner, `${key}.${name}`);
})(en, '');

/** Whether a text with this key writes the value as JavaScript does: `{score}`, not a plural. */
const isPlain = (key: string | null, name: string) =>
    [...texts].some(
        ([full, text]) => (key === null || full.endsWith(`.${key}`)) && text.includes(`{${name}}`),
    );

/** What an expression can give: both sides of `a ?? b` and of a condition, a template's parts. */
function results(node: ts.Expression): ts.Expression[] {
    if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) {
        return results(node.expression);
    }
    if (ts.isConditionalExpression(node)) {
        return [...results(node.whenTrue), ...results(node.whenFalse)];
    }
    if (ts.isBinaryExpression(node)) {
        const operator = node.operatorToken.getText();
        if (operator === '??' || operator === '||') {
            return [...results(node.left), ...results(node.right)];
        }
        if (operator === '&&') return results(node.right);
    }
    if (ts.isTemplateExpression(node)) {
        return node.templateSpans.flatMap((span) => results(span.expression));
    }
    return [node];
}

type Printed = { name: string | null; value: ts.Expression; place: string };

/** Everything that becomes text: between two tags, in a label, or inside a translated text. */
function printedIn(path: string): Printed[] {
    const tree = ts.createSourceFile(
        path,
        readFileSync(path, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
    );
    const found: Printed[] = [];
    const add = (name: string | null, expression: ts.Expression) => {
        for (const value of results(expression)) {
            const { line } = tree.getLineAndCharacterOfPosition(value.getStart());
            found.push({ name, value, place: `${path}:${line + 1} ${value.getText()}` });
        }
    };
    (function visit(node: ts.Node) {
        if (ts.isJsxExpression(node) && node.expression) {
            const isText = ts.isJsxAttribute(node.parent)
                ? /^(aria-label|aria-valuetext|alt|title)$/.test(node.parent.name.getText())
                : true;
            if (isText) add(null, node.expression);
        }
        if (
            ts.isCallExpression(node) &&
            /^t([A-Z]\w*)?(\.rich)?$/.test(node.expression.getText())
        ) {
            const [key, values] = node.arguments;
            const given = values && ts.isObjectLiteralExpression(values) ? values.properties : [];
            for (const property of given) {
                const name = property.name?.getText() ?? '';
                if (!isPlain(ts.isStringLiteral(key) ? key.text : null, name)) continue;
                if (ts.isPropertyAssignment(property)) add(name, property.initializer);
                if (ts.isShorthandPropertyAssignment(property)) add(name, property.name);
            }
        }
        ts.forEachChild(node, visit);
    })(tree);
    return found;
}

const printed = sources.flatMap(printedIn);

/** The last name in `submission.score` or `bestScore`; a call has none. */
const lastName = (value: ts.Expression) =>
    ts.isIdentifier(value)
        ? value.text
        : ts.isPropertyAccessExpression(value)
          ? value.name.text
          : '';

describe('what the API sends is not printed as it came', () => {
    it('finds what the pages print', () => {
        expect(printed.length).toBeGreaterThan(2000);
        expect(printed.filter(({ name }) => name === 'score').length).toBeGreaterThan(5);
    });

    it('a score goes through formatScore or formatShortScore, for its decimal separator', () => {
        const exceptions = [
            // Whole points: the API has no decimals here.
            /^components\/hybrid-competition-panel\.tsx/,
            /^components\/theory\//,
            // Texts already: written with Intl before they came here, or the word "Score".
            /^components\/home-problems-section\.tsx:\d+ featured\.score$/,
            /^components\/home-today-panel\.tsx:\d+ lastScore$/,
            / labels\.\w+$/,
        ];
        const raw = printed.filter(
            ({ name, value }) =>
                (ts.isCallExpression(value) && /\.toFixed$/.test(value.expression.getText())) ||
                /score$/i.test(lastName(value)) ||
                (/score$/i.test(name ?? '') && lastName(value) !== ''),
        );
        const places = raw.map(({ place }) => place);
        expect(places.filter((place) => !exceptions.some((one) => one.test(place)))).toEqual([]);
    });

    it('a country goes through getCountryDisplayName, for its name in the page language', () => {
        const raw = printed.filter(
            ({ value }) =>
                ts.isPropertyAccessExpression(value) &&
                (value.name.text === 'countryName' ||
                    (value.name.text === 'name' &&
                        /countr(y|ies)/i.test(value.expression.getText()))),
        );
        expect(raw.map(({ place }) => place)).toEqual([]);
    });
});
