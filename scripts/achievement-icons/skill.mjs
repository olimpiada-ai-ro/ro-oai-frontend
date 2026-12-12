import {
    centered,
    circle,
    colors,
    group,
    ink,
    line,
    move,
    pair,
    paper,
    path,
    sparkle,
    star,
    times,
    turn,
} from './drawing.mjs';

// The three difficulty stones share a cut and have one, two or three bars.
function stone(tone) {
    const [a, b, c, d, e] = colors[tone];
    return (
        path('M7 55L33 24H95L121 55L64 118Z', tone, ink, 8) +
        path('M7 55L33 24H95L121 55L64 118Z', tone, a, 2.4) +
        path('M9 55L33 26L39 55Z', a) +
        path('M33 26L39 55L64 26Z', c) +
        path('M39 55L64 26L89 55Z', b) +
        path('M64 26H95L89 55Z', d) +
        path('M95 26L89 55H119Z', b) +
        path('M10 55H40L64 116Z', d) +
        path('M88 55H119L64 116Z', e) +
        path('M40 55L64 116L88 55Z', tone) +
        path('M9 55L64 116L41 83Z', b) +
        path('M88 55L64 116L96 69Z', d) +
        line('M9 55H119M37 53L64 26', a, 1.8) +
        line('M16 52L34 31H45', paper, 3)
    );
}

function perfection(level, tone) {
    return (
        stone(tone) +
        times(level, (i) =>
            move(64 + (i - (level - 1) / 2) * 17, 0, path('M-3 6H8L3 17H-8Z', tone, ink, 3.8)),
        ) +
        path('M32 63L44 51L57 64L85 35L97 47L57 88Z', ink, ink, 5.2) +
        path('M32 61L44 49L57 62L85 33L97 45L57 86Z', 'pearl', ink, 4.2) +
        line('M42 60L57 75L85 46', paper, 4) +
        sparkle(109, 28, 8, colors[tone][0], ink) +
        sparkle(22, 76, 6, colors[tone][1])
    );
}

function shard(tone) {
    const [a, b, c, d, e] = colors[tone];
    return (
        path('M64 10L87 41L80 96L64 112L48 96L41 41Z', tone, ink, 4.3) +
        path('M64 14L56 44L43 41Z', a) +
        path('M64 14L56 44H72Z', b) +
        path('M64 14L72 44L85 41Z', c) +
        path('M43 41L56 44L60 105L50 95Z', b) +
        path('M85 41L72 44L68 105L78 95Z', d) +
        path('M56 44H72L67 105L64 110L60 105Z', e, null, null, 0.35) +
        line('M47 41L63 19M55 48L56 62', paper, 2.8)
    );
}

function cluster() {
    return (
        turn(-39, 64, 100, centered(64, 78, 0.82, shard('mint'))) +
        turn(39, 64, 100, centered(64, 78, 0.82, shard('red'))) +
        centered(64, 63, 1.05, shard('blue')) +
        pair(
            path('M7 74L28 80L64 104V122L26 104Z', 'goldMetal', ink, 4) +
                path('M15 81L64 110L50 111L27 97Z', '#ffdf72'),
        ) +
        star(64, 97, 20) +
        sparkle(50, 41, 9) +
        sparkle(91, 17, 7, 'gold', ink)
    );
}

function stopwatch() {
    return (
        group(
            'rotate(12 67 67)',
            path('M61 27V17H55V6H82V17H76V28Z', 'silverMetal', ink, 4) +
                path('M97 34L105 23L115 32L105 44Z', 'red', ink, 4) +
                circle(68, 69, 49, 'goldMetal', ink, 4.6) +
                circle(68, 69, 41, 'midnight', ink, 3.5) +
                times(12, (i) =>
                    turn(
                        i * 30,
                        68,
                        69,
                        line(
                            'M68 33V' + (i % 3 === 0 ? 41 : 37),
                            i % 3 === 0 ? '#d8f355' : '#beafff',
                            i % 3 === 0 ? 4 : 2.5,
                        ),
                    ),
                ) +
                path('M68 31A38 38 0 0 1 101 50L93 55A29 29 0 0 0 68 40Z', '#ff806f'),
        ) +
        line('M12 49H39M8 64H32M13 79H39', ink, 11) +
        line('M12 49H39M8 64H32M13 79H39', '#f7f4ff', 5) +
        path('M80 27L39 74H63L52 112L99 58H74Z', 'lime', ink, 4.3) +
        path('M74 38L46 71H68L60 98L80 63H65Z', '#fcffcb') +
        sparkle(104, 88, 7)
    );
}

function drop() {
    return (
        pair(
            path('M24 63Q18 49 9 44Q4 64 24 73Z', 'red', ink, 3.5) +
                path('M24 85Q16 76 6 84Q14 98 28 93Z', 'pink', ink, 3.5),
        ) +
        path('M66 5C59 26 23 45 23 78A41 41 0 0 0 105 78C105 54 88 31 66 5Z', 'red', ink, 4.8) +
        path('M67 15Q101 56 101 79Q98 111 71 115Q94 90 83 63Z', '#a51a49') +
        path('M30 74Q33 49 64 22Q46 56 43 84Z', '#ffc1b3') +
        path('M64 36L90 77L64 107L39 77Z', 'redDark', ink, 3.4) +
        path('M64 38L65 77L40 77Z', '#ff9874') +
        path('M65 77L89 77L64 105Z', '#ff525a') +
        star(64, 75, 18) +
        sparkle(41, 49, 9) +
        sparkle(98, 26, 8, 'gold', ink)
    );
}

function secondWind() {
    return (
        path('M109 51Q114 84 80 105L92 116L48 114L57 73L70 87Q97 82 109 51Z', 'violet', ink, 4.4) +
        path('M48 114L70 87L57 73Z', '#c6abff') +
        line('M57 110Q95 98 103 77', '#e6ceff', 2.4) +
        path(
            'M11 68H43Q71 68 70 46C70 13 29 10 26 40L42 42Q45 30 53 41Q59 51 44 51H11Z',
            'ice',
            ink,
            4,
        ) +
        line('M17 56H46Q63 56 59 42', '#e6ffff', 2.6) +
        line('M7 82H39M18 96H36', ink, 10) +
        line('M7 82H39M18 96H36', '#64e3ce', 4) +
        turn(12, 86, 39, star(86, 39, 31, 'lime')) +
        sparkle(41, 23, 7) +
        sparkle(110, 88, 7, 'ice', ink)
    );
}

function simulation() {
    return (
        circle(62, 65, 48, 'violetDark', ink, 4.2) +
        circle(62, 65, 42, null, '#ad96ff', 2) +
        times(12, (i) => turn(i * 30, 62, 65, line('M62 28V32', '#dfd8ff', 2))) +
        path('M9 60A55 55 0 0 1 103 27L116 14V54H76L91 39A39 39 0 0 0 23 61Z', 'ice', ink, 4) +
        path('M116 14L97 48H83L94 39L87 32L99 35Z', '#dafaff') +
        path(
            'M117 70A55 55 0 0 1 24 102L11 115V75H52L37 90A39 39 0 0 0 103 69Z',
            'violet',
            ink,
            4,
        ) +
        line('M34 99Q72 130 106 88', '#c8b3ff', 3) +
        path('M50 40L91 64L50 89Z', 'lime', ink, 4) +
        path('M53 45L84 64L53 64Z', '#f4ffc0')
    );
}
export const skill = {
    'perfect-easy': perfection(1, 'mint'),
    'perfect-medium': perfection(2, 'blue'),
    'perfect-hard': perfection(3, 'red'),
    'versatile-solver': cluster(),
    'speed-demon': stopwatch(),
    'first-blood': drop(),
    'first-upsolve': secondWind(),
    'first-simulation': simulation(),
};
