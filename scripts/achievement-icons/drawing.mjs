// 128-unit enamel pin artwork. Use paths for lettering so every locale and host
// renders the same shapes, including pages that block downloaded fonts.
export const ink = '#1c1738';
export const paper = '#fffefa';

const ramps = {
    gold: ['fff4bf', 'ffdc71', 'ffb538', 'c05a23', '68273a'],
    bronze: ['ffdfbd', 'ffab74', 'e17740', '994438', '4d1f37'],
    silver: ['ffffff', 'c5e7ff', '84aed9', '466393', '23325b'],
    mint: ['d2fff1', '80f2cb', '25cfac', '098682', '063c55'],
    ice: ['e5fbff', '82e0ff', '34bcf7', '226fb9', '263b76'],
    blue: ['e2f6ff', '7dc5ff', '427dfc', '3b40d6', '1d1b68'],
    violet: ['f3eaff', 'cfc1ff', 'a58af6', '673dda', '371989'],
    pink: ['ffe4f9', 'f6adcf', 'f167a7', 'b13073', '631c5c'],
    red: ['fff3c9', 'ffafa1', 'ff7967', 'd73d50', '782145'],
    lime: ['fbffdd', 'e7f996', 'cce34e', '82a21a', '355055'],
};

export const colors = Object.fromEntries(
    Object.entries(ramps).map(([name, stops]) => [name, stops.map((color) => '#' + color)]),
);

const gradients = {
    midnight: ['#514187', '#392c6c', '#211a47', '#1b1738'],
    pearl: ['#ffffff', '#ffffff', '#f2f0ff', '#ece6ff'],
    blaze: ['#fff87d', '#ffac18', '#ff5730', '#e62a45', '#750639'],
    sky: ['#753aca', '#ff5872', '#ffb04d', '#fff394'],
};
for (const [family, [a, b, c, d, e]] of Object.entries(colors)) {
    gradients[family] = [a, b, c, d];
    gradients[family + 'Metal'] = [a, b, b, c, d, c];
    gradients[family + 'Dark'] = [d, e, '#241b4f'];
}

function gradient(id) {
    const vector = id.endsWith('Metal') ? 'x2="70%" y2="100%"' : 'x2="0" y2="100%"';
    const list = gradients[id];
    // Short tonal shifts echo the offset layers of the platform interface.
    const offsets = id.endsWith('Metal') ? [0, 34, 41, 42, 82, 100] : [0, 44, 47, 100];
    const stops = list
        .map(
            (color, i) =>
                '<stop offset="' +
                (list.length === 4 || list.length === 6
                    ? offsets[i]
                    : Math.round((i * 100) / (list.length - 1))) +
                '%" stop-color="' +
                color +
                '"/>',
        )
        .join('');
    return '<linearGradient id="' + id + '" ' + vector + '>' + stops + '</linearGradient>';
}

export function svg(art) {
    const palette = [...new Set([...art.matchAll(/url\(#(\w+)\)/g)].map((match) => match[1]))];
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none" stroke-linecap="round" stroke-linejoin="round">\n<defs>\n' +
        palette.map(gradient).join('\n') +
        '\n</defs>\n' +
        art.replaceAll('/>', '/>\n') +
        '\n</svg>\n'
    );
}

const paint = (color) => (gradients[color] ? 'url(#' + color + ')' : color);
const style = (fill, stroke, width, opacity) =>
    (fill ? ' fill="' + paint(fill) + '"' : '') +
    (stroke ? ' stroke="' + paint(stroke) + '" stroke-width="' + (width ?? 3) + '"' : '') +
    (opacity != null ? ' opacity="' + opacity + '"' : '');
export const path = (d, ...args) => '<path d="' + d + '"' + style(...args) + '/>';
export const line = (d, stroke = ink, width = 3, opacity) => path(d, null, stroke, width, opacity);
export const circle = (cx, cy, r, ...args) =>
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"' + style(...args) + '/>';
export const group = (transform, art) => '<g transform="' + transform + '">' + art + '</g>';
export const pair = (art) => art + group('translate(128 0) scale(-1 1)', art);
export const move = (x, y, art) => group('translate(' + x + ' ' + y + ')', art);
export const turn = (deg, x, y, art) => group('rotate(' + deg + ' ' + x + ' ' + y + ')', art);
export const centered = (x, y, s, art) =>
    group('translate(' + x + ' ' + y + ') scale(' + s + ') translate(-64 -64)', art);
export const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

export function sparkle(x, y, size, fill = paper, outline = null) {
    return group(
        'translate(' + x + ' ' + y + ') scale(' + size / 10 + ')',
        path(
            'M-2-9H2V-3H4V-2H9V2H3V4H2V9H-2V3H-4V2H-9V-2H-3V-4H-2Z',
            fill,
            outline,
            outline ? 3 : 0,
        ),
    );
}

export function star(x, y, r, metal = 'gold') {
    const [a, b, c, d] = colors[metal];
    return group(
        'translate(' + x + ' ' + y + ') scale(' + r / 32 + ')',
        path('M0-32L10-11L33-8L16 8L20 31L0 20L-20 31L-16 8L-33-8L-10-11Z', metal, ink, 5) +
            path('M0 0V-32L-10-11L-33-8Z', a) +
            path('M0 0L10-11L33-8Z', b) +
            path('M0 0L33-8L16 8L20 31Z', c) +
            path('M0 0L20 31L0 20Z', d) +
            path('M0 0L-20 31L-16 8Z', b) +
            line('M-25-7L-8-9L-1-24', paper, 2.4),
    );
}

// A dimensional edge, a reflected highlight and a dark lip give separate layers
// enough contrast to survive the 28px mobile showcase.
export function rim(d, metal = 'gold', face = 'midnight', width = 9) {
    return line(d, ink, width + 7) + line(d, metal + 'Metal', width) + path(d, face, ink, 2.5);
}
export function facets(d, metal = 'gold') {
    return path(d, metal + 'Metal', ink, 3.8);
}

// Custom, tabular, bevel-cut figures. All glyphs occupy a 20 x 30 cell.
const glyphs = {
    0: 'M5 0H15L20 5V25L15 30H5L0 25V5ZM8 6L7 7V23L8 24H12L13 23V7L12 6Z',
    1: 'M1 6L9 0H15V24H20V30H1V24H8V9L1 13Z',
    2: 'M0 5L5 0H15L20 5V14L7 23V24H20V30H0V20L13 11V7L12 6H8L7 7V10H0Z',
    3: 'M0 4L4 0H16L20 4V12L17 15L20 18V26L16 30H4L0 26V21H7V23L8 24H12L13 23V19L12 18H6V12H12L13 11V7L12 6H8L7 7V9H0Z',
    4: 'M10 0H18V17H21V23H18V30H11V23H0V16ZM11 9L6 17H11Z',
    5: 'M1 0H20V6H7L6.6 11H15L20 16V25L15 30H4L0 26V21H7V23L8 24H12L13 23V18L12 17H0Z',
    6: 'M5 0H16L20 4V9H13V7L12 6H8L7 7V12H16L20 16V26L16 30H4L0 26V5ZM7 18V23L8 24H12L13 23V19L12 18Z',
    7: 'M0 0H20V6L10 30H2L13 6H0Z',
    '%': 'M15 0H20L5 30H0ZM0 2L2 0H7L9 2V9L7 11H2L0 9ZM11 21L13 19H18L20 21V28L18 30H13L11 28Z',
    I: 'M1 0H19V6H14V24H19V30H1V24H6V6H1Z',
    O: 'M5 0H15L20 5V25L15 30H5L0 25V5ZM8 6L7 7V23L8 24H12L13 23V7L12 6Z',
    A: 'M5 0H15L21 30H14L13 24H7L6 30H-1ZM10 7L8 18H12Z',
};

export function number(text, x, y, height, fill = 'pearl', shade = ink) {
    const units = String(text).split('');
    const w = units.length * 23 - 3;
    const digits = units
        .map((c, i) => move(i * 23, 0, '<path fill-rule="evenodd" d="' + glyphs[c] + '"/>'))
        .join('');
    const shadow = shade
        ? '<g transform="translate(0 1.6)" stroke="' +
          shade +
          '" stroke-width="3.5">' +
          digits +
          '</g>'
        : '';
    return group(
        'translate(' +
            x +
            ' ' +
            y +
            ') scale(' +
            (height / 30).toFixed(3) +
            ') translate(' +
            -w / 2 +
            ' -15)',
        shadow + '<g fill="' + paint(fill) + '">' + digits + '</g>',
    );
}

export function wings(level, metal = 'silver', top = 28) {
    return move(
        0,
        top - 28,
        pair(
            times(level, (i) =>
                move(
                    0,
                    i * 12,
                    path(
                        'M43 40L' + (5 + i * 4) + ' 28Q' + (7 + i * 4) + ' 47 20 52L46 64Z',
                        metal + 'Metal',
                        ink,
                        3.4,
                    ) +
                        line('M' + (10 + i * 4) + ' 33L33 41', paper, 2, 0.8) +
                        path(
                            'M' + (12 + i * 4) + ' 40L42 50L43 59L20 49Z',
                            colors[metal][3],
                            null,
                            null,
                            0.52,
                        ),
                ),
            ),
        ),
    );
}

export function laurel(metal = 'gold', spread = 1) {
    return centered(
        64,
        64,
        spread,
        pair(
            line('M56 113Q10 100 14 54', ink, 7) +
                line('M56 113Q10 100 14 54', metal, 3) +
                times(5, (i) =>
                    turn(
                        -i * 14,
                        64,
                        64,
                        facets('M15 67Q0 57 13 38Q24 51 15 67Z', metal) +
                            line('M14 45L15 57', colors[metal][0], 1.7),
                    ),
                ),
        ),
    );
}
