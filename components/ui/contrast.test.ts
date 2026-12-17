// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { badgeVariants } from './badge';
import { buttonVariants } from './button';

/**
 * The theme's colours as `app/globals.css` defines them, and the contrast of the pairs that
 * components put together: 4.5 to 1 or more for a text, at rest and under the pointer, and 3
 * to 1 for an icon (WCAG 2.2, 1.4.3 and 1.4.11).
 */
const css = readFileSync('app/globals.css', 'utf8');

type Rules = Record<string, string>;

/** The variables of a rule; `holding` picks one of several rules with the same selector. */
function block(selector: string, holding = ''): Rules {
    for (
        let at = css.indexOf(`${selector} {`);
        at >= 0;
        at = css.indexOf(`${selector} {`, at + 1)
    ) {
        const alone = at === 0 || /[\n}]\s*$/.test(css.slice(Math.max(0, at - 40), at));
        const body = css.slice(at, css.indexOf('}', at));
        if (!alone || !body.includes(`--${holding}`)) continue;
        return Object.fromEntries(
            [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
                name,
                value.replace(/\s+/g, ' ').trim(),
            ]),
        );
    }
    throw new Error(`No rule for ${selector} with --${holding}`);
}

const CLASSIC = "html[data-interface-theme='onia-v1']";
const root = { ...block(':root'), ...block(':root', 'live-signal') };
const dark = { ...block('.dark'), ...block('.dark', 'live-signal') };
const shell = block('.platform-page-shell');
const darkShell = block('.dark .platform-page-shell');
const classic = block(`${CLASSIC} :where(.platform-page-shell, .platform-overlay-surface)`);
const home = block('.home-page-shell');
const darkHome = block('.dark .home-page-shell');
const classicHome = block(`${CLASSIC} .home-page-shell`);
const band = block('.live-band');
const panel = block('.home-accent-panel');
const classicPanel = block(`${CLASSIC} .home-accent-panel`);
// Plain takes the classic rules, with its own tokens under them and its ink over them.
const PLAIN = "html[data-interface-theme='plain']";
const plainRoot = block(PLAIN);
const plainDark = block(`html.dark[data-interface-theme='plain']`);
const plainShells = ':is(.platform-page-shell, .platform-overlay-surface, .home-page-shell)';
const plainInk = block(`${PLAIN}\n    ${plainShells}`);
const plainDarkInk = block(`html.dark[data-interface-theme='plain']\n    ${plainShells}`);

// In the order the cascade applies them. On the platform's pages dark mode keeps the
// platform's own colours in the classic style, because `.dark .platform-page-shell` weighs
// more than the classic rule; on the home page the classic rule weighs more.
const platform = {
    light: [root, shell],
    dark: [root, dark, shell, darkShell],
    'classic light': [root, shell, classic],
    'classic dark': [root, dark, shell, classic, darkShell],
    // Plain's classic rule weighs more than `.dark .platform-page-shell`.
    'plain light': [root, plainRoot, shell, classic, plainInk],
    'plain dark': [
        root,
        dark,
        plainRoot,
        plainDark,
        shell,
        darkShell,
        classic,
        plainInk,
        plainDarkInk,
    ],
};
type Theme = keyof typeof platform;
const classicDarkHome = block(`html.dark[data-interface-theme='onia-v1'] .home-page-shell`);
const homePage: Record<Theme, Rules[]> = {
    light: [root, home],
    dark: [root, dark, home, darkHome],
    'classic light': [root, home, classicHome],
    'classic dark': [root, dark, home, darkHome, classicHome, classicDarkHome],
    'plain light': [root, plainRoot, home, classicHome, plainInk],
    'plain dark': [
        root,
        dark,
        plainRoot,
        plainDark,
        home,
        darkHome,
        classicHome,
        plainInk,
        plainDarkInk,
    ],
};
/** The styles built on the classic rules. */
const onClassic = (theme: Theme) => theme.startsWith('classic') || theme.startsWith('plain');
const liveBand = (pages: Record<Theme, Rules[]>, theme: Theme) => [
    ...pages[theme],
    band,
    ...(onClassic(theme) ? [block(`${CLASSIC} .live-band`)] : []),
];
const accentPanel = (theme: Theme) => [
    ...homePage[theme],
    panel,
    ...(onClassic(theme) ? [classicPanel] : []),
];
const everyTheme = Object.keys(platform) as Theme[];

/** Red, green and blue from 0 to 255, and the share of the colour. */
type Rgba = [number, number, number, number];

const encode = (x: number) =>
    255 * Math.min(1, x <= 0.0031308 ? 12.92 * Math.max(x, 0) : 1.055 * x ** (1 / 2.4) - 0.055);
const decode = (x: number) => {
    const v = x / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

function fromHsl(h: number, s: number, l: number): Rgba {
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n: number) => {
        const k = (n + h / 30) % 12;
        return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [f(0), f(8), f(4), 1];
}

function fromOklab(l: number, a: number, b: number): Rgba {
    const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        encode(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
        encode(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
        encode(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
        1,
    ];
}

function toOklab([red, green, blue]: Rgba) {
    const [r, g, b] = [decode(red), decode(green), decode(blue)];
    const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
        1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
        0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
    ];
}

/** The arguments between a function's brackets, with functions inside them left whole. */
function split(inside: string) {
    const parts = [''];
    let depth = 0;
    for (const letter of inside) {
        if (letter === '(') depth++;
        if (letter === ')') depth--;
        if (letter === ',' && depth === 0) parts.push('');
        else parts[parts.length - 1] += letter;
    }
    return parts.map((part) => part.trim());
}

/** A CSS colour under the rules of a theme, as the browser gets it. */
function read(rules: Rules[], value: string): Rgba {
    const call = /^([\w-]+)\((.*)\)$/.exec(value);
    if (value === 'transparent') return [0, 0, 0, 0];
    if (value === 'white') return [255, 255, 255, 1];
    const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value);
    if (hex) return [1, 2, 3].map((i) => parseInt(hex[i], 16)).concat(1) as Rgba;
    const triple = /^([\d.]+) ([\d.]+)%? ([\d.]+)%?$/.exec(call ? call[2] : value);
    if (triple) {
        const [, x, y, z] = triple.map(Number);
        return call?.[1] === 'oklch'
            ? fromOklab(x, y * Math.cos((z * Math.PI) / 180), y * Math.sin((z * Math.PI) / 180))
            : fromHsl(x, y, z);
    }
    if (call?.[1] === 'hsl') return read(rules, call[2]);
    if (call?.[1] === 'var') {
        const [name, fallback] = split(call[2]);
        const found = rules.findLast((rule) => name.slice(2) in rule)?.[name.slice(2)];
        if (found ?? fallback) return read(rules, (found ?? fallback) as string);
        throw new Error(`${name} is not defined`);
    }
    if (call?.[1] === 'color-mix') {
        const [space, first, second] = split(call[2]);
        const [, top, share] = /^(.*\)|[\w#-]+) ([\d.]+)%$/.exec(first) ?? [];
        const [a, b] = [read(rules, top), read(rules, second)];
        const part = Number(share) / 100;
        if (b[3] === 0) return [a[0], a[1], a[2], a[3] * part];
        if (space !== 'in oklab') throw new Error(`This test cannot mix two colours ${space}`);
        const [x, y] = [toOklab(a), toOklab(b)];
        const [l, m, n] = x.map((v, i) => v * part + y[i] * (1 - part));
        return fromOklab(l, m, n);
    }
    throw new Error(`This test cannot read the colour ${value}`);
}

const over = (top: Rgba, under: Rgba, share = 1) =>
    [0, 1, 2]
        .map((i) => top[i] * top[3] * share + under[i] * (1 - top[3] * share))
        .concat(1) as Rgba;
const luminance = ([red, green, blue]: Rgba) =>
    0.2126 * decode(red) + 0.7152 * decode(green) + 0.0722 * decode(blue);
/** The contrast of a text on a background, see-through texts included. */
function contrast(text: Rgba, background: Rgba, share = 1) {
    const [high, low] = [luminance(over(text, background, share)), luminance(background)].sort(
        (a, b) => b - a,
    );
    return Math.round(((high + 0.05) / (low + 0.05)) * 100) / 100;
}

/** The colours a set of classes gives, at rest and under the pointer, on the page's background. */
function pairsOf(classes: string, theme: Theme, page: string) {
    const rules = platform[theme];
    const known = (name: string) => rules.some((rule) => name in rule);
    const pick = (state: string, what: 'bg' | 'text') => {
        const found = classes
            .split(/\s+/)
            .map((name) => new RegExp(`^${state}${what}-([\\w-]+?)(?:/(\\d+))?$`).exec(name))
            .filter((match): match is RegExpExecArray => match !== null && known(match[1]))
            .at(-1);
        return found ? { name: found[1], share: found[2] ? Number(found[2]) / 100 : 1 } : null;
    };
    const behind = read(rules, `var(--${page})`);
    const paint = (layer: { name: string; share: number } | null) =>
        layer ? over(read(rules, `var(--${layer.name})`), behind, layer.share) : behind;
    const restBackground = pick('', 'bg');
    const restText = pick('', 'text') ?? { name: 'foreground', share: 1 };
    return {
        rest: contrast(paint(restText), paint(restBackground)),
        pointer: contrast(
            paint(pick('hover:', 'text') ?? restText),
            paint(pick('hover:', 'bg') ?? restBackground),
        ),
    };
}

/** Expects `least` to 1 or more for each `text on surface` of the list, under these rules. */
function expectReadable(rules: Rules[], pairs: string[], least = 4.5) {
    for (const pair of pairs) {
        const [text, surface] = pair.split(' on ').map((name) => read(rules, `var(--${name})`));
        expect(contrast(text, surface), pair).toBeGreaterThanOrEqual(least);
    }
}

describe('the contrast of the theme', () => {
    const variants = ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const;
    const cases = [
        ...variants.map((variant) => ['button', variant, buttonVariants({ variant })] as const),
        ...(['default', 'secondary', 'destructive', 'outline'] as const).map(
            (variant) => ['badge', variant, badgeVariants({ variant })] as const,
        ),
    ];

    it.each(
        everyTheme.flatMap((theme) =>
            cases.map(([what, variant, classes]) => [what, variant, theme, classes] as const),
        ),
    )('of a %s, %s, in %s: at rest and under the pointer', (_what, _variant, theme, classes) => {
        for (const page of ['background', 'platform-paper']) {
            const { rest, pointer } = pairsOf(classes, theme, page);
            expect(rest, `at rest on ${page}`).toBeGreaterThanOrEqual(4.5);
            expect(pointer, `under the pointer on ${page}`).toBeGreaterThanOrEqual(4.5);
        }
    });

    it.each(everyTheme)('of the shared grey and the shared red as text, in %s', (theme) => {
        const rules = platform[theme];
        expectReadable(
            rules,
            ['muted-foreground', 'destructive'].flatMap((text) =>
                [
                    'background',
                    'card',
                    'muted',
                    'secondary',
                    'platform-paper',
                    'platform-paper-strong',
                ].map((surface) => `${text} on ${surface}`),
            ),
        );
        // An error box: the red as text on a tenth of itself.
        const [red, paper] = ['destructive', 'platform-paper'].map((x) =>
            read(rules, `var(--${x})`),
        );
        expect(contrast(red, over(red, paper, 0.1))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(everyTheme)('of the coral, under a text and as a text, in %s', (theme) => {
        const rules = platform[theme];
        expectReadable(rules, [
            'platform-on-accent on platform-coral',
            'platform-coral-strong on platform-paper',
            'platform-coral-strong on platform-paper-strong',
        ]);
        // The error icon of the sign-in page, on a box of its own colour.
        const [strong, coral, paper] = [
            'platform-coral-strong',
            'platform-coral',
            'platform-paper',
        ].map((x) => read(rules, `var(--${x})`));
        expect(contrast(strong, over(coral, paper, 0.14))).toBeGreaterThanOrEqual(3);
    });

    it.each(everyTheme)('of the texts on a violet panel, in %s', (theme) => {
        const rules = platform[theme];
        expectReadable(rules, ['platform-on-violet-accent on platform-violet-strong']);
        // `text-white dark:text-[var(--platform-on-accent)]`, and its softer `opacity-85`.
        const text = theme.endsWith('dark')
            ? read(rules, 'var(--platform-on-accent)')
            : read(rules, 'white');
        const violet = read(rules, 'var(--platform-violet-strong)');
        expect(contrast(text, violet, 0.85)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(everyTheme)('of the home page, in %s', (theme) => {
        expectReadable(homePage[theme], [
            'home-violet on home-paper',
            'home-violet on home-paper-strong',
            'home-paper on home-violet',
            'home-paper-muted on home-violet',
            'home-on-violet-accent on home-violet',
            'home-paper-muted on home-ink',
            'home-on-ink-accent on home-ink',
            'home-on-accent on home-citron',
            'home-on-accent on home-coral',
        ]);
        expectReadable(accentPanel(theme), [
            'home-ink on home-citron',
            'home-ink-muted-strong on home-citron',
            'home-citron on home-ink',
        ]);
    });

    it.each(everyTheme)('of the competitions that run now, in %s', (theme) => {
        for (const pages of [platform, homePage])
            expectReadable(liveBand(pages, theme), [
                'live-on-signal on live-signal',
                'live-paper on live-violet',
                'live-on-violet-muted on live-violet',
                'live-violet on live-paper',
                'live-on-accent on live-citron',
            ]);
    });

    it.each(everyTheme)('of the code, in articles and in their editor, in %s', (theme) => {
        const name = theme.endsWith('dark')
            ? '.dark .themed-html .code-block'
            : '.themed-html .code-block';
        const rules = [...platform[theme], codeColours(name), block(name, 'code-fg-muted')];
        expectReadable(
            rules,
            [...Object.keys(codeColours(name)), 'code-fg-muted'].flatMap((text) => [
                `${text} on platform-paper`,
                `${text} on platform-paper-strong`,
            ]),
        );
    });
});

/** The `--hl-*` colours, which the published code blocks share with the article editor. */
function codeColours(selector: string) {
    const at = css.indexOf(`${selector},\n`);
    const body = css.slice(at, css.indexOf('}', at));
    const found = [...body.matchAll(/--(hl-[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        value,
    ]);
    expect(found.length, `the syntax colours of ${selector}`).toBeGreaterThan(5);
    return Object.fromEntries(found) as Rules;
}

/**
 * Tailwind's own yellow, amber, orange, green… are fills: as a text they need the shade 700
 * or a darker one in light mode (600 has 2.7 to 3.3:1 on the platform's paper), and a light
 * one only behind `dark:`. The platform's coral is a fill too; its texts and icons take
 * `--platform-coral-strong`.
 */
const TOO_LIGHT =
    /^(?:(?!dark:)[\w[\]=&*-]+:)*(?:\[&>svg\]:)?text-(?:(?:yellow|amber|lime|orange|green|emerald|teal|cyan|sky)-[3-6]00|(?:red|rose|pink)-[345]00|(?:gray|slate|zinc|neutral|stone)-[34]00|\[var\(--(?:platform|home)-coral\)\])(?:\/\d+)?$/;

it('no text of the site takes a colour too light for light mode', () => {
    const files = ['app', 'components', 'lib'].flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: 'utf8' })
            .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
            .map((name) => join(folder, name)),
    );
    const found = files.flatMap((file) =>
        readFileSync(file, 'utf8')
            .split(/[\s'"`]+/)
            .filter((word) => TOO_LIGHT.test(word))
            .map((word) => `${file}: ${word}`),
    );
    expect(files.length).toBeGreaterThan(300);
    expect(found).toEqual([]);
});
