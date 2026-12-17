import {
    circle,
    colors,
    ink,
    line,
    number,
    pair,
    paper,
    path,
    sparkle,
    star,
    times,
    turn,
    wings,
    laurel,
} from './drawing.mjs';

function ribbon(metal, ioai) {
    const silk = ioai ? 'violet' : 'blue';
    return (
        pair(
            path('M17 7H47L67 45L51 62Z', silk, ink, 4) +
                path('M21 9H40L59 45L51 57Z', silk + 'Dark') +
                path('M26 9H32L54 44L51 48Z', metal + 'Metal') +
                line('M39 10L50 32', colors[silk][1], 2) +
                line('M44 11L57 34', paper, 1, 0.6),
        ) +
        path('M69 7H102L74 57H43Z', silk, ink, 3.8) +
        path('M71 10H99L89 27L55 42Z', silk + 'Dark', null, null, 0.55) +
        path('M82 9H90L69 46H62Z', metal + 'Metal') +
        line('M73 11L61 33', paper, 1.8)
    );
}

function coin(metal, ioai = false) {
    const [a, b, c, d, e] = colors[metal];
    const y = ioai ? 75 : 76;
    return (
        ribbon(metal, ioai) +
        path('M49 32Q49 29 52 29H76Q79 29 79 32V48H49Z', metal + 'Metal', ink, 3.2) +
        line('M55 35H73', e, 3.5) +
        circle(64, y + 2, 46, e, ink, 4) +
        circle(64, y, 46, metal + 'Metal', ink, 3.4) +
        circle(64, y, 42, null, a, 1.4) +
        times(32, (i) =>
            turn(i * 11.25, 64, y, line('M64 ' + (y - 40) + 'v2.5', i % 2 ? d : a, 2.1)),
        ) +
        circle(64, y, 35, ioai ? 'midnight' : metal, e, 2.8) +
        circle(64, y, 32, null, ioai ? c : a, 1) +
        (ioai ? emblem(metal) : laurels(metal)) +
        sparkle(31, 43, 11) +
        sparkle(102, 96, 7, a) +
        pair(sparkle(10, 58, 5, b, ink))
    );
}

function laurels(metal) {
    const [a, , c, d, e] = colors[metal];
    return (
        pair(
            line('M56 103Q35 93 40 68', e, 2.4) +
                times(5, (i) =>
                    turn(
                        -i * 19,
                        64,
                        76,
                        path('M39 75Q31 67 43 58Q46 67 39 75Z', d, e, 1.5) +
                            line('M42 61L39 66', a, 1.2),
                    ),
                ),
        ) +
        number(metal === 'silver' ? 2 : 3, 64, 76, 34, 'pearl', e) +
        star(64, 49, 6, metal) +
        path('M59 102L64 98L69 102L64 106Z', c, e, 1.5)
    );
}

// A connected cube sits in the centre of the international medals.
// The enamel lettering is drawn into a separate curved bar.
function emblem(metal) {
    const [a, b, c, d] = colors[metal];
    return (
        path('M64 46L86 58V82L64 94L42 82V58Z', metal + 'Dark', metal + 'Metal', 3) +
        path('M64 46L86 58L64 71L42 58Z', metal) +
        path('M64 71V94L42 82V58Z', d) +
        path('M64 71L86 58V82L64 94Z', c) +
        path('M64 52L77 59L64 66L51 59Z', ink) +
        line('M42 58L64 71L86 58M64 71V94M64 46V53M42 82L55 74M73 74L86 82', a, 2.6) +
        [
            [64, 46],
            [86, 58],
            [42, 58],
            [64, 71],
            [42, 82],
            [86, 82],
        ]
            .map(([x, y]) => circle(x, y, 4.1, a, ink, 2))
            .join('') +
        pair(
            path('M36 97L4 86L13 101L6 113L40 115Z', metal + 'Metal', ink, 3.5) +
                path('M20 107L35 115L26 119Z', d, ink, 2.6),
        ) +
        path('M20 91Q64 100 108 91L104 113Q64 123 24 113Z', 'midnight', ink, 5) +
        line('M20 91Q64 100 108 91L104 113Q64 123 24 113Z', metal + 'Metal', 2.2) +
        number('IOAI', 45, 105, 10.6, a, null) +
        path('M62 106L64 103L66 106L64 109Z', b) +
        number('2026', 83, 105, 10.6, a, null)
    );
}

function champion() {
    return (
        pair(
            path('M45 73L17 58L5 30L15 33L16 17L32 32L39 25Z', 'goldMetal', ink, 3.6) +
                line('M13 40L30 51M22 30L31 42', '#fffcec', 2.6),
        ) +
        laurel('gold', 0.98) +
        path('M55 67H73L70 85L83 97H45L58 85Z', 'goldMetal', ink, 3.8) +
        path('M55 68H73L71 80L57 82Z', '#9a3721') +
        pair(
            path('M41 38H24Q22 61 48 64L49 74Q12 69 14 32Q14 28 20 28H40Z', 'gold', ink, 3.5) +
                line('M18 45Q14 28 25 32', '#fffde3', 2),
        ) +
        path('M33 21H95C94 62 81 78 64 78C47 78 34 62 33 21Z', 'gold', ink, 4) +
        path('M37 24H46Q47 67 61 75Q39 68 37 24Z', '#fff199') +
        path('M82 28L91 24Q89 68 68 74Q84 59 82 28Z', '#dc6117') +
        path('M38 31H91L90 39Q67 33 39 43Z', '#a13211', null, null, 0.55) +
        path('M31 19Q64 15 97 19L95 31Q64 36 33 31Z', 'goldMetal', ink, 3.4) +
        line('M36 22Q64 19 90 22', paper, 2.6) +
        star(64, 52, 15, 'gold') +
        line('M60 51L64 48V57', '#8d3926', 3) +
        path('M42 93H86L92 116H36Z', 'midnight', ink, 4) +
        path('M39 92L45 88H83L89 92V98H39Z', 'goldMetal', ink, 3) +
        path('M32 113H96V121H32Z', 'goldMetal', ink, 3) +
        line('M46 105H82', '#fec32c', 3) +
        path('M57 105L64 98L71 105L64 113Z', 'violet', ink, 2.8) +
        sparkle(90, 20, 13) +
        sparkle(47, 44, 7) +
        sparkle(31, 8, 6, 'gold', ink) +
        sparkle(100, 77, 8, paper, ink)
    );
}

function podium() {
    return (
        wings(3, 'silver', 42) +
        circle(64, 62, 47, 'blueDark', ink, 4) +
        circle(64, 62, 42, null, 'iceMetal', 2.5) +
        pair(line('M27 58L34 54M31 39L39 42M45 25L50 32', '#91dbff', 3)) +
        star(64, 33, 26) +
        path('M9 73L19 64H45V111H9Z', 'silver', ink, 4) +
        path('M83 76H109L119 85V111H83Z', 'bronze', ink, 4) +
        path('M41 62L46 55H82L87 62V111H41Z', 'gold', ink, 4) +
        line('M14 74H36M46 63H82M92 86H115', paper, 2.8) +
        number(2, 25, 92, 17, 'midnight', null) +
        number(1, 64, 86, 30, 'midnight', null) +
        number(3, 103, 97, 14, 'midnight', null) +
        path('M7 109H121L115 117H13Z', 'silverMetal', ink, 3.5) +
        sparkle(46, 27, 9)
    );
}

export const medals = {
    champion: champion(),
    'silver-medalist': coin('silver'),
    'bronze-medalist': coin('bronze'),
    'podium-finisher': podium(),
    ...Object.fromEntries(
        ['gold', 'silver', 'bronze'].map((metal) => ['ioai-2026-' + metal, coin(metal, true)]),
    ),
};
