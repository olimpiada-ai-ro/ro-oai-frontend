import {
    centered,
    circle,
    colors,
    group,
    ink,
    line,
    move,
    number,
    pair,
    paper,
    path,
    rim,
    sparkle,
    star,
    times,
    wings,
} from './drawing.mjs';

// Each solve level adds a pair of pins to a hexagonal processor.
function processor(level, accent) {
    const [a, b, c, , e] = colors[accent];
    const trim = level === 5 ? 'lime' : accent;
    return (
        pair(
            times(level, (i) =>
                move(
                    0,
                    i * 12 - (level - 1) * 6,
                    path('M30 60H5V68H30Z', trim + 'Metal', ink, 3) + line('M7 62H20', a, 1.5),
                ),
            ),
        ) +
        rim('M64 11L92 22L103 35V91L92 105L64 117L36 105L25 91V35L36 22Z', trim, 'midnight', 11) +
        path('M64 14L91 25L100 37V90L90 102L64 114L38 102L28 90V37L37 25Z', accent + 'Dark') +
        path('M28 43L37 26L64 14L91 26L100 43L64 32Z', accent, null, null, 0.6) +
        pair(
            line('M31 52V38L38 30H45M31 76V88L39 96H45', b, 2.4) +
                line('M37 41L42 36H50M37 84L43 91H51', c, 2) +
                circle(50, 36, 2.5, a) +
                circle(51, 91, 2.5, a),
        ) +
        path('M34 46L64 34L94 46V81L64 94L34 81Z', e, null, null, 0.55) +
        pair(path('M44 101L56 105L64 111L52 106Z', trim + 'Metal')) +
        group(
            'translate(64 100)',
            times(level, (i) =>
                move((i - (level - 1) / 2) * 9, 0, path('M0-4L3.5 0L0 4L-3.5 0Z', a, ink, 1)),
            ),
        ) +
        (level >= 4
            ? star(64, 24, level === 5 ? 17 : 13, level === 5 ? 'lime' : 'gold')
            : path('M53 25L64 17L75 25L64 34Z', accent, ink, 2.5) +
              path('M53 25L64 17L64 25L75 25L64 29Z', a)) +
        sparkle(29, 31, 7) +
        (level >= 3 ? sparkle(104, 88, 7) : '')
    );
}

function solves(value, level, accent) {
    return processor(level, accent) + number(value, 64, 63, value >= 100 ? 26 : 37);
}
function firstSolve() {
    return (
        centered(62, 67, 0.94, processor(1, 'mint')) +
        path('M29 64L42 51L56 65L95 24L109 37L56 94Z', 'mint', ink, 5) +
        path('M29 64L42 51L56 65V79ZM56 65L95 24L109 37L95 34L56 79Z', paper) +
        line('M35 64L42 57L56 71L95 30', '#d7ffec', 2) +
        sparkle(99, 22, 11, '#fffa9a', ink) +
        sparkle(115, 49, 6, '#a6ffe7', ink)
    );
}

const shield = 'M64 17L106 30V65Q106 95 64 116Q22 95 22 65V30Z';
function heraldry(accent, trim) {
    const [a, b, c] = colors[accent];
    return (
        rim(shield, trim, accent + 'Dark', 11) +
        pair(
            path('M26 33L64 21V40L33 48V70L26 63Z', accent) +
                path('M26 33L41 40L64 34V22Z', a, null, null, 0.36) +
                path('M29 78L60 99L64 111Q39 99 29 78Z', c) +
                line('M36 88L64 107', b, 2),
        ) +
        line('M29 51V70M99 51V70', a, 2.4)
    );
}
function compete(value, level, accent, trim) {
    return (
        wings(level, trim, 19) +
        heraldry(accent, trim) +
        (level === 4
            ? path('M44 31L38 12L55 20L64 5L73 20L90 12L84 31Z', 'gold', ink, 3.8) +
              path('M54 21L64 6V29Z', '#fff2ab') +
              line('M47 29H81', '#ffe987', 3)
            : star(64, 24, 13 + level, trim)) +
        number(value, 64, 63, value === 5 ? 40 : 36) +
        path('M50 89L64 94L78 89L64 102Z', trim + 'Metal', ink, 2) +
        sparkle(22, 33, 7) +
        (level >= 3 ? sparkle(103, 82, 8) : '')
    );
}

function flag(color) {
    return (
        line('M83 94L34 24', ink, 9) +
        line('M83 94L34 24', 'silverMetal', 4) +
        path('M34 26Q19 27 7 47L20 50L17 68Q30 49 51 51Z', color, ink, 3.5) +
        path('M10 46Q21 39 40 38L34 27Q17 31 10 46Z', colors[color][1]) +
        line('M17 39L31 30', paper, 2) +
        circle(33, 24, 5, 'gold', ink, 2.7)
    );
}

function competitor() {
    return (
        centered(64, 71, 0.87, heraldry('violet', 'silver')) +
        flag('pink') +
        group('translate(128 0) scale(-1 1)', flag('ice')) +
        star(64, 79, 22) +
        sparkle(65, 30, 9, 'gold', ink)
    );
}

function elite() {
    return (
        wings(3, 'gold', 31) +
        heraldry('violet', 'gold') +
        path('M34 40L25 13L48 26L64 6L80 26L103 13L94 40Z', 'gold', ink, 4) +
        path('M32 22L48 30L40 37ZM64 11L64 35L51 28ZM95 22L90 35L80 30Z', '#fff8b6') +
        path('M57 30L64 20L71 30L64 38Z', 'pink', ink, 2.5) +
        number('10%', 64, 64, 28) +
        star(64, 96, 10) +
        sparkle(99, 23, 9)
    );
}

export const milestones = {
    'first-solve': firstSolve(),
    'solve-10': solves(10, 1, 'mint'),
    'solve-50': solves(50, 2, 'ice'),
    'solve-100': solves(100, 3, 'blue'),
    'solve-250': solves(250, 4, 'red'),
    'solve-500': solves(500, 5, 'violet'),
    'first-competition': competitor(),
    'compete-5': compete(5, 1, 'blue', 'silver'),
    'compete-10': compete(10, 2, 'violet', 'silver'),
    'compete-25': compete(25, 3, 'red', 'gold'),
    'compete-50': compete(50, 4, 'violet', 'gold'),
    'top-10-percent': elite(),
};
