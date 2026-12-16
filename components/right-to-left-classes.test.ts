import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { place, sources, visit } from '@/components/__fixtures__/site-sources';

/*
 * On the Arabic and Hebrew pages a line begins on the right. A class that names the left or the
 * right side of its element (`mr-2`) stays on that side there, and the space it was to leave
 * between an icon and its label ends up beyond the icon. One that names the start or the end
 * (`me-2`) changes sides with the page.
 */

type SourceClass = {
    /** `components/footer.tsx:83` */
    where: string;
    file: string;
    /** The class as written, with its variants: `sm:hover:-ml-2`. */
    name: string;
    /** All the classes written in the same string. */
    beside: string[];
};

const classes: SourceClass[] = sources.flatMap(({ path, tree }) => {
    const found: SourceClass[] = [];
    visit(tree, (node) => {
        if (!ts.isStringLiteralLike(node) && !ts.isTemplateHead(node) && !ts.isTemplateTail(node))
            return;
        const beside = node.text.split(/\s+/).filter(Boolean);
        for (const name of beside)
            found.push({ where: place(path, node), file: path, name, beside });
    });
    return found;
});

/** The variants of a class and what it does: `sm:[&>svg]:-ml-2` is `sm:[&>svg]` and `-ml-2`. */
function parts(name: string) {
    let depth = 0;
    let end = 0;
    for (let i = 0; i < name.length; i += 1) {
        if (name[i] === '[') depth += 1;
        if (name[i] === ']') depth -= 1;
        if (name[i] === ':' && depth === 0) end = i + 1;
    }
    return { variants: name.slice(0, end), utility: name.slice(end).replace(/^!/, '') };
}

/** A class with an opposite for right-to-left pages next to it says what happens on both. */
function hasTwin({ name, beside }: SourceClass, kind: RegExp) {
    if (/(^|:)(rtl|ltr):/.test(name)) return true;
    return beside.some((other) => {
        const { variants, utility } = parts(other);
        return /(^|:)rtl:/.test(variants) && kind.test(utility);
    });
}

const list = (found: SourceClass[]) => found.map(({ where, name }) => `${where} ${name}`);

describe('the classes of the site on a right-to-left page', () => {
    it('reads the classes it is about', () => {
        expect(classes.length).toBeGreaterThan(20_000);
        expect(parts('sm:[&>svg~*]:-ml-2')).toEqual({
            variants: 'sm:[&>svg~*]:',
            utility: '-ml-2',
        });
    });

    it('leaves space before or after an element, not on its left or right', () => {
        const kind = /^-?[mp][lr]-/;
        const meant = ({ file, name }: SourceClass) =>
            // Room for the shadows of the cards, which fall to the right on every page.
            (file === 'components/problem-details.tsx' && /^xl:(-mr|pr)-2$/.test(name)) ||
            // The lists of the legal documents: legal-document-shell.tsx sets their sides.
            /^components\/legal\/(terms|privacy)-(en|ro)\.tsx$/.test(file);

        const found = classes.filter(
            (one) => kind.test(parts(one.name).utility) && !hasTwin(one, kind) && !meant(one),
        );
        // Write ms- or me-, ps- or pe- instead.
        expect(list(found)).toEqual([]);
    });

    it('puts the space between neighbours on the side of the one before', () => {
        // Tailwind gives each neighbour but the first a left margin, or border.
        const found = classes.filter((one) => {
            const { utility } = parts(one.name);
            return (
                (/^-?space-x-/.test(utility) && !/-(0|reverse)$/.test(utility)
                    ? !hasTwin(one, /^space-x-reverse$/)
                    : false) ||
                (/^divide-x(-\d+)?$/.test(utility) ? !hasTwin(one, /^divide-x-reverse$/) : false)
            );
        });
        // Use a gap, or add rtl:space-x-reverse or rtl:divide-x-reverse.
        expect(list(found)).toEqual([]);
    });

    it('places elements and borders by the start and the end of the line', () => {
        // The middle is the same from both sides, and `auto` is no place.
        const kind = /^(-?(left|right)-(?!1\/2$|\[50%\]$|auto$)|(border|rounded)-[lr](-|$))/;
        const meant = ({ file, name }: SourceClass) =>
            // A panel comes from the side it is asked for: the header asks by the language.
            (file === 'components/ui/sheet.tsx' &&
                /^((left|right)-0|border-[lr])$/.test(parts(name).utility)) ||
            // A chart, drawn from left to right on every page.
            file === 'components/rating/rating-distribution.tsx';

        const found = classes.filter(
            (one) => kind.test(parts(one.name).utility) && !hasTwin(one, kind) && !meant(one),
        );
        // Write start- or end-, border-s or border-e, rounded-s or rounded-e instead.
        expect(list(found)).toEqual([]);
    });

    it('aligns text with the start or the end of the line at every width', () => {
        // app/globals.css turns `text-left` round, but it does not reach `sm:text-left`.
        const kind = /^text-(left|right)$/;
        const found = classes.filter((one) => {
            const { variants, utility } = parts(one.name);
            return variants !== '' && kind.test(utility) && !hasTwin(one, kind);
        });
        // Write text-start or text-end instead.
        expect(list(found)).toEqual([]);
    });

    it('moves what moves on hover the way the line runs', () => {
        const kind = /^-?translate-x-/;
        const found = classes.filter((one) => {
            const { variants, utility } = parts(one.name);
            return /hover:/.test(variants) && kind.test(utility) && !hasTwin(one, kind);
        });
        // Add the opposite move: rtl:group-hover:-translate-x-1.
        expect(list(found)).toEqual([]);
    });

    it('turns the arrows that point along the line', () => {
        /** Which turn makes an arrow its own mirror image. The last two do it for any of them. */
        const turns: Array<[icon: RegExp, turn: string]> = [
            [/^(Arrow|Chevrons?|Move)(Left|Right)$/, 'rtl:rotate-180'],
            [/^(Arrow|Move)(UpRight|DownLeft)$/, 'rtl:-rotate-90'],
            [/^(Arrow|Move)(UpLeft|DownRight)$/, 'rtl:rotate-90'],
            [/^(Arrow|Chevrons?|Corner|Move)(Up|Down|Left|Right)*(Left|Right)/, 'rtl:-scale-x-100'],
            // The older class for it, in app/globals.css.
            [/^(Arrow|Chevrons?|Corner|Move)(Up|Down|Left|Right)*(Left|Right)/, 'rtl-flip'],
        ];
        const drawnLeftToRight = (node: ts.Node): boolean => {
            for (let at = node.parent; at; at = at.parent) {
                if (ts.isJsxElement(at) && / dir="ltr"/.test(at.openingElement.getText())) {
                    return true;
                }
            }
            return false;
        };

        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            visit(tree, (node) => {
                if (!ts.isJsxSelfClosingElement(node)) return;
                const icon = node.tagName.getText().replace(/Icon$/, '');
                const fit = turns.filter(([kind]) => kind.test(icon)).map(([, turn]) => turn);
                // The sign on the Enter key is the same everywhere.
                if (fit.length === 0 || icon === 'CornerDownLeft') return;
                seen += 1;
                const given = node.getText().split(/[\s"'`]+/);
                if (!fit.some((turn) => given.includes(turn)) && !drawnLeftToRight(node)) {
                    found.push(`${place(path, node)} ${icon}: ${fit.join(' or ')}`);
                }
            });
        }
        expect(seen).toBeGreaterThan(150);
        expect(found).toEqual([]);
    });

    it('turns the arrowheads drawn by hand', () => {
        // A line that goes to one side and comes back: "15 18 9 12 15 6".
        const arrowhead = /^(\d+) \d+ (\d+) \d+ \1 \d+$/;
        let seen = 0;
        const found: string[] = [];
        for (const { path, tree } of sources) {
            visit(tree, (node) => {
                if (!ts.isJsxAttribute(node) || node.name.getText() !== 'points') return;
                const { initializer } = node;
                if (!initializer || !ts.isStringLiteral(initializer)) return;
                const points = arrowhead.exec(initializer.text);
                if (!points || points[1] === points[2]) return;
                seen += 1;
                let picture: ts.Node = node;
                while (
                    !ts.isJsxElement(picture) ||
                    picture.openingElement.tagName.getText() !== 'svg'
                )
                    picture = picture.parent;
                if (!/\brtl:rotate-180\b/.test(picture.openingElement.getText()))
                    found.push(place(path, picture));
            });
        }
        expect(seen).toBe(4);
        expect(found).toEqual([]);
    });
});
