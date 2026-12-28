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
} from './drawing.mjs';

function flame(value, tone, core, rank) {
    const [a, b, c] = colors[tone];
    return (
        (rank === 4
            ? pair(path('M17 51L6 37L9 20L19 34Z', tone, ink, 3.8)) + star(102, 17, 11, 'lime')
            : '') +
        path(
            'M60 5C68 36 42 39 42 58Q27 48 30 33C-3 72 19 121 63 121C104 121 127 79 96 39Q97 55 86 59Q96 29 60 5Z',
            tone,
            ink,
            4.6,
        ) +
        path('M65 12C72 40 49 45 53 73C31 71 24 52 28 41C30 58 45 60 45 60C45 42 70 35 65 12Z', a) +
        path('M91 98Q123 78 98 48Q103 61 84 68Z', b) +
        path(
            'M64 117Q15 109 26 63Q31 75 41 74C61 72 62 47 70 36Q88 62 75 75Q86 73 93 64Q110 103 64 117Z',
            core,
        ) +
        path(
            'M62 112Q33 111 34 85Q50 94 67 55Q68 73 68 87Q83 77 91 78Q92 107 62 112Z',
            colors[core][0],
        ) +
        path('M25 87L37 70H50L64 57L78 70H91L103 87L92 110Q64 130 36 110Z', 'midnight', ink, 3.5) +
        line('M32 89L41 75H52L64 64L76 75H87L96 89', colors[core][1], 2.5) +
        number(value, 64, 92, value === 100 ? 25 : 29) +
        (rank > 1 ? sparkle(40, 24, 7, colors[core][1], ink) : '') +
        (rank > 2 ? sparkle(108, 70, 7, a) : '') +
        path('M57 112L64 116L71 112Z', c)
    );
}

function owl() {
    return (
        circle(64, 65, 52, 'violetDark', ink, 4) +
        circle(64, 65, 47, null, '#ac90fa', 2) +
        path('M82 34Q54 39 64 10A16 16 0 1 0 82 34Z', 'gold', ink, 2.4) +
        sparkle(39, 26, 6, '#eff07e') +
        sparkle(87, 21, 4) +
        path(
            'M64 46Q39 46 12 27L23 62Q9 85 28 106L38 100Q64 135 90 100L100 106Q119 85 105 62L116 27Q89 46 64 46Z',
            'violet',
            ink,
            4.6,
        ) +
        pair(
            path('M20 36L40 50L26 58Z', colors.violet[4]) +
                path('M26 73Q20 88 29 101L40 91Z', 'violetDark') +
                line('M26 83L28 91', '#b087ff', 2),
        ) +
        path('M64 84Q48 92 32 83Q37 109 64 117Q91 109 96 83Q80 92 64 84Z', 'pearl', ink, 3) +
        path('M57 105L64 110L71 105M42 93L52 98L58 94M70 94L76 98L86 93', '#9d8bd3') +
        pair(
            circle(44, 68, 22, 'gold', ink, 4) +
                circle(44, 68, 17, null, '#fff6b4', 2.4) +
                circle(47, 67, 11.8, ink) +
                circle(50, 62, 4, paper) +
                circle(43, 72, 2, '#aca8ff'),
        ) +
        path('M54 83L64 74L74 83L64 97Z', 'gold', ink, 3.5) +
        path('M64 78L71 83L64 93Z', '#e77831') +
        path('M35 41Q55 40 64 50Q73 40 93 41L64 63Z', 'violet', ink, 3.5) +
        path('M58 50L64 45L70 50L64 57Z', '#d4ee59') +
        line('M24 111L104 111', ink, 6) +
        line('M24 111L104 111', '#8b74cc', 2.5) +
        pair(
            line('M43 109V115M51 109V115', ink, 8) + line('M43 109V115M51 109V115', '#ffcd49', 3.6),
        )
    );
}

function bird() {
    return (
        times(5, (i) =>
            turn(
                -60 + i * 30,
                64,
                66,
                line('M64 6V13', ink, 7.5) + line('M64 6V13', '#ffc458', 3.7),
            ),
        ) +
        circle(64, 66, 46, 'sky', ink, 4) +
        circle(64, 66, 40, null, '#ffdea2', 2) +
        circle(64, 67, 29, 'gold', '#ffed92', 3) +
        path('M76 85Q69 108 83 112H96M58 90L54 112H65', null, ink, 6) +
        path('M86 46L120 56L89 67Z', 'gold', ink, 4) +
        line('M97 57L111 56', ink, 2) +
        path(
            'M9 85L38 81Q49 70 52 54Q55 39 70 36L60 23Q77 23 84 35Q103 39 100 59Q96 72 92 84Q83 109 45 99L15 115L24 96Z',
            'ice',
            ink,
            4.5,
        ) +
        path('M71 99C85 93 94 79 97 60Q78 48 62 67L45 96Q57 101 71 99Z', '#fffcda') +
        path('M49 93L64 73Q70 83 91 78Q79 103 49 93Z', 'gold') +
        path('M60 63Q75 73 56 88Q37 99 7 67L30 69Q20 63 19 51Q45 57 60 63Z', 'blue', ink, 4) +
        path('M24 56L59 66L61 72L35 67Z', '#7de0fc') +
        line('M21 74L46 80', '#98c6ff', 3) +
        circle(84, 51, 8, ink) +
        circle(86, 48, 3, paper) +
        line('M38 113H98', ink, 4) +
        sparkle(41, 36, 7)
    );
}

function newYearSubmission() {
    const rays = 'M26 7V14M26 36V43M8 25H15M37 25H44';
    const sparks = 'M13 12L18 17M34 33L39 38M13 38L18 33M34 17L39 12';
    // The plane and firework cover the ticks at three and eleven.
    const ticks = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10]
        .map((hour) =>
            turn(
                hour * 30,
                60,
                67,
                hour % 3 === 0 ? line('M60 30V36', '#ffe875', 5) : line('M60 30V33', '#d2c2ff', 3),
            ),
        )
        .join('');
    return (
        circle(60, 67, 53, 'goldMetal', ink, 4.5) +
        line('M15 54A47 47 0 0 1 85 27', paper, 2.5) +
        circle(60, 67, 43, 'violetDark', ink, 3.5) +
        ticks +
        // The minute hand is two minutes shy of midnight.
        line('M60 67L52 33', ink, 7) +
        line('M60 67L52 33', paper, 3.5) +
        path('M60 41L66 50L63 65H57L54 50Z', 'gold', ink, 2.5) +
        circle(60, 67, 7, 'gold', ink, 3.5) +
        circle(60, 67, 2, ink) +
        circle(26, 25, 12, ink) +
        line(rays + sparks, ink, 8) +
        line(rays, '#ffe36b', 3.8) +
        line(sparks, '#ff789b', 3.8) +
        sparkle(26, 25, 8, paper) +
        star(100, 19, 13) +
        sparkle(117, 35, 7, '#c7abff', ink) +
        sparkle(41, 79, 6, '#bbecff') +
        path('M53 88L122 54L99 117L84 101L69 113L70 96Z', 'ice', ink, 4.5) +
        path('M53 88L122 54L70 96Z', paper, ink, 3) +
        path('M70 96L122 54L80 96L69 113Z', 'violet', ink, 3) +
        path('M80 96L122 54L99 117Z', 'ice', ink, 3) +
        line('M87 95L110 70', paper, 3)
    );
}

export const daily = {
    'streak-7': flame(7, 'red', 'gold', 1),
    'streak-14': flame(14, 'pink', 'red', 2),
    'streak-30': flame(30, 'violet', 'pink', 3),
    'streak-100': flame(100, 'blue', 'ice', 4),
    'early-bird': bird(),
    'night-owl': owl(),
    'new-year-submission-2027': newYearSubmission(),
};
