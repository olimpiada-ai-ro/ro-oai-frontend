import {
    circle,
    colors,
    ink,
    line,
    move,
    number,
    pair,
    paper,
    path,
    sparkle,
    star,
    times,
    turn,
} from './drawing.mjs';

function pen(tone) {
    const [a, b, , d] = colors[tone];
    return (
        path(
            'M39 85Q38 55 60 35L65 45L69 26Q84 12 116 8L107 33L94 40L104 41Q100 56 84 66L70 68L76 73Q62 83 39 85Z',
            tone,
            ink,
            4,
        ) +
        path('M41 81L111 12Q90 20 73 36L64 57L60 43Q45 57 41 81Z', b) +
        path('M47 81L95 34L85 52L61 62L69 63L63 74Z', d) +
        line('M32 98Q63 52 102 23', ink, 5.5) +
        line('M32 96Q64 51 98 25', a, 2.4) +
        line('M76 30Q86 21 99 18', paper, 3)
    );
}

function author(count, tone, trim) {
    return (
        path('M35 104Q23 77 24 48Q24 35 17 35V25H81L90 102Z', 'pearl', ink, 4) +
        path('M24 50H7V34Q7 24 16 24Q24 24 24 34Z', trim, ink, 3.8) +
        path('M12 37H22V48H12Z', colors[trim][3]) +
        path('M31 33H52V45H31Z', tone) +
        line('M31 54H51M32 63H45', ink, 3.5) +
        path('M14 109Q10 100 19 88H92L90 114H24Q17 114 14 109Z', trim + 'Metal', ink, 4) +
        line('M20 95L45 95', paper, 2) +
        pen(tone) +
        path('M65 70H98L112 87V110L103 119H55L47 109V87Z', 'midnight', ink, 4) +
        path('M61 65H99V76H61Z', trim + 'Metal', ink, 3.4) +
        line('M55 90V104L60 110M105 90V104L100 110', colors[tone][2], 2.7) +
        (count === 1
            ? path('M80 81Q58 108 80 111Q102 108 80 81Z', 'mint', ink, 2.5) +
              circle(76, 101, 2.2, paper)
            : number(count, 80, 96, 23)) +
        (count >= 10 ? sparkle(40, 13, 7, colors[trim][1], ink) : '') +
        (count >= 25 ? star(105, 64, 13) : '')
    );
}

function book(tone) {
    return (
        pair(
            path('M64 82Q42 68 8 67V110Q37 107 64 120Z', tone, ink, 4) +
                path('M64 72Q44 57 15 58V102Q40 102 64 113Z', 'pearl', ink, 3.4) +
                path('M18 94Q46 94 62 105V109Q45 100 18 100Z', colors[tone][1]) +
                line('M23 77Q43 78 54 85M23 86Q43 87 54 94', colors[tone][3], 2.7),
        ) + line('M64 77V118', ink, 4)
    );
}

function lightbulb() {
    return (
        book('violet') +
        times(7, (i) =>
            turn(-90 + i * 30, 64, 43, line('M64 5V11', ink, 7) + line('M64 5V11', '#ffca58', 3.3)),
        ) +
        path('M53 74C51 58 38 59 38 43A26 26 0 0 1 90 43C90 59 77 58 75 74Z', 'gold', ink, 4) +
        line('M45 42Q45 30 57 26', paper, 4) +
        line('M60 72L59 53L51 44L57 40L64 47L71 40L77 44L69 53L68 72', ink, 3.3) +
        path('M51 71H77V81L69 88H59L51 81Z', 'silverMetal', ink, 3.7) +
        line('M53 79H75', ink, 2.8) +
        sparkle(87, 30, 7)
    );
}

function reader() {
    return (
        move(0, -5, book('blue')) +
        path('M26 78H42V116L34 109L26 116Z', 'red', ink, 3.5) +
        turn(
            -8,
            64,
            54,
            path('M68 68L83 56L115 89Q124 104 107 111L99 108Z', 'violet', ink, 4.4) +
                line('M87 71L108 94', '#e2c7ff', 3) +
                circle(54, 44, 36, 'goldMetal', ink, 4) +
                circle(54, 44, 28, 'iceDark', ink, 3) +
                path('M29 44Q31 20 53 19L76 31L40 64Z', '#71d2ee', null, null, 0.4) +
                line('M35 39Q37 31 45 28', paper, 3.2) +
                path('M54 26L60 38L72 44L60 50L54 62L48 50L36 44L48 38Z', 'lime', ink, 3),
        ) +
        sparkle(99, 28, 8, 'lime', ink)
    );
}

function mentor() {
    return (
        book('mint') +
        pair(path('M37 53L20 26L44 33L51 18L64 32V62Z', 'lime', ink, 3.8)) +
        path('M64 6L91 45L79 72H49L37 45Z', 'goldMetal', ink, 4.2) +
        path('M64 13V68H51L41 45Z', '#ffedaa') +
        line('M64 11V44', ink, 3.8) +
        circle(64, 46, 6, ink) +
        path('M40 60H88L94 96L64 115L34 96Z', 'violetDark', ink, 4) +
        line('M43 65H85M40 94L64 108L88 94', '#d0baff', 2.4) +
        number(10, 64, 83, 27) +
        sparkle(83, 40, 9)
    );
}

function theory() {
    return (
        path('M22 51H106V103L92 117H22Z', 'violet', ink, 4.5) +
        path('M30 64H98V101L89 109H30Z', 'pearl', ink, 3.2) +
        path('M89 109V99H98Z', colors.violet[2], ink, 2.4) +
        number(7, 64, 87, 31, 'midnight', null) +
        pair(line('M38 81H44M38 89H44M38 97H44', '#9383dc', 3)) +
        path('M29 35V56Q64 74 99 56V35Z', 'violet', ink, 4) +
        path('M6 31L64 8L122 31L64 54Z', 'midnight', ink, 4.3) +
        path('M14 31L64 12L113 31L64 32Z', '#8160df') +
        line('M64 30L113 35V66', ink, 7.5) +
        line('M64 30L113 35V66', '#d9ef55', 3.6) +
        circle(64, 30, 5, 'lime', ink, 2.8) +
        path('M112 57L106 79L121 79L116 57Z', 'lime', ink, 3.1) +
        circle(113, 57, 4.5, 'gold', ink, 2.4)
    );
}

export const writing = {
    'first-article': author(1, 'mint', 'silver'),
    'article-author-5': author(5, 'ice', 'silver'),
    'article-author-10': author(10, 'violet', 'gold'),
    'article-author-25': author(25, 'red', 'gold'),
    'first-editorial': lightbulb(),
    'editorial-author-10': mentor(),
    'first-editorial-read': reader(),
    'theory-streak-7': theory(),
};
