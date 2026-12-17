const TAU = Math.PI * 2;
const accent = ['#ffb070', '#ffa262', '#ff7141', '#ffb65c'];
const sprites = [
    [
        '......#......',
        '.....###.....',
        '......#......',
        '..#...#...#..',
        '...#..#..#...',
        '....#.#.#....',
        '#############',
        '....#.#.#....',
        '...#..#..#...',
        '..#...#...#..',
        '......#......',
        '.....###.....',
        '......#......',
    ],
    [
        '......#......',
        '......#......',
        '.....###.....',
        '.....###.....',
        '....#####....',
        '...#######...',
        '....#####....',
        '..#########..',
        '...#######...',
        '.###########.',
        '#############',
        '.....###.....',
        '.....###.....',
    ],
    [
        '..###...###..',
        '.#...#.#...#.',
        '..#########..',
        '.............',
        '.###########.',
        '.#....#....#.',
        '.#....#....#.',
        '.###########.',
        '..#...#...#..',
        '..#...#...#..',
        '..#...#...#..',
        '..#########..',
        '.............',
    ],
    [
        '......#......',
        '......#......',
        '...#######...',
        '..#########..',
        '.###.###.###.',
        '.###.###.###.',
        '.###########.',
        '.####...####.',
        '..#########..',
        '..#########..',
        '...#.....#...',
        '..###...###..',
        '.............',
    ],
];

/** The Winter-Warmup artwork uses a 520 × 268 pixel grid. Scenes follow the four rounds. */
export function createWorkshop(canvas: HTMLCanvasElement, initialScene: number) {
    const terrain = Object.assign(document.createElement('canvas'), {
        width: canvas.width,
        height: canvas.height,
    });
    const background = terrain.getContext('2d');
    const foreground = canvas.getContext('2d', { alpha: false });
    if (!foreground || !background) return null;
    const ctx = foreground,
        bg = background;
    const { width: W, height: H } = canvas;
    // The workshop occupies the rightmost 320 pixels, leaving room for the title on the left.
    const shift = W - 320;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let selected = sprites[initialScene] ? initialScene : 0;
    let aimX = 0,
        aimY = 0,
        pointerX = 0,
        pointerY = 0;
    // A fixed seed keeps the snowfall and stars stable across page loads.
    let state = 4412;
    function rand() {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    }

    function pixel(
        context: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        c: string,
    ) {
        context.fillStyle = c;
        context.fillRect(Math.round(x), Math.round(y), w, h);
    }
    const rect = (x: number, y: number, w: number, h: number, c: string) =>
        pixel(ctx, x, y, w, h, c);

    function ridge(y: number, amp: number, col: string, seed: number) {
        for (let x = 0; x < W; x += 3) {
            const v =
                y + Math.sin((x + seed) * 0.022) * amp + Math.sin((x + seed) * 0.053) * amp * 0.3;
            pixel(bg, x, v, 3, H - Math.round(v), col);
        }
    }

    function pine(
        context: CanvasRenderingContext2D,
        x: number,
        y: number,
        h: number,
        c1: string,
        c2: string,
        snow = false,
    ) {
        const top = y - h;
        pixel(context, x - 1, y - 6, 3, 7, '#271517');
        for (let row = 0; row < 3; row++) {
            const stemY = top + Math.floor(h * 0.2 * row);
            const tiers = Math.floor((h * (0.5 + row * 0.05)) / 2);
            for (let j = 0; j < tiers; j++) {
                const half = Math.floor(j * (0.45 + 0.12 * row)) + 1;
                const yy = stemY + j * 2;
                pixel(context, x - half, yy, half * 2 + 1, 2, c1);
                pixel(context, x + 1, yy, Math.max(1, half - 1), 2, c2);
                if (snow && (j % 4 === 0 || j === tiers - 1))
                    pixel(context, x - half, yy, Math.ceil(half * 0.78), 1, '#eabfa1');
            }
        }
    }

    // Paint the landscape just once, then composite particles and characters above it.
    function prepareTerrain() {
        const sky = bg.createLinearGradient(0, 0, 0, 165);
        sky.addColorStop(0, '#1b0c13');
        sky.addColorStop(0.52, '#532423');
        sky.addColorStop(1, '#a34e32');
        bg.fillStyle = sky;
        bg.fillRect(0, 0, W, H);
        for (let i = 0; i < 148; i++) {
            const x = Math.floor(rand() * W),
                y = Math.floor(rand() * 152);
            pixel(bg, x, y, 1, 1, i % 9 === 0 ? '#d7885f' : '#744137');
        }
        ridge(124, 11, '#422328', 0);
        ridge(135, 10, '#6e3d39', 25);
        ridge(146, 6, '#39242a', 120);
        for (let i = 0; i < 35; i++) {
            const x = (i * 11 + Math.floor(rand() * 5)) % W;
            const h = 14 + Math.floor(rand() * 18);
            pine(bg, x, 157 + Math.floor(rand() * 9), h, '#382329', '#2d1e23');
        }
        ridge(170, 7, '#a57a61', 55);
        ridge(177, 6, '#b58f71', 80);
        ridge(187, 6, '#786050', 152);
        for (let x = 0; x < W; x += 4) {
            const y = 169 + Math.sin(x * 0.024 + 1.9) * 5;
            if (x % 12 !== 0) pixel(bg, x, y, 3, 1, '#dcb79a');
        }
        for (let i = 0; i < 94; i++) {
            const x = Math.floor(rand() * W),
                y = 169 + Math.floor(rand() * 55);
            pixel(
                bg,
                x,
                y,
                1 + Math.floor(rand() * 6),
                1,
                ['#ddbc9b', '#846958', '#b4967b', '#c8a78b'][i % 4],
            );
        }
        const trees = [
            [15, 193, 51],
            [34, 190, 43],
            [296 + shift, 188, 51],
            [310 + shift, 195, 46],
            [75 + shift, 170, 25],
        ];
        for (const [x, y, h] of trees) pine(bg, x, y, h, '#382529', '#613b33', true);
    }
    prepareTerrain();
    const stars = Array.from(
        { length: 74 },
        () => [rand() * W, rand() * 140, rand() * TAU, rand() > 0.84] as const,
    );
    const flakes = Array.from({ length: 198 }, () => [
        rand() * W,
        rand() * H,
        6 + rand() * 18,
        rand() * TAU,
        rand() > 0.84 ? 2 : 1,
    ]);
    const embers = Array.from({ length: 50 }, () => [rand() * 105, rand(), rand() * TAU]);

    function floatingGlobe(t: number) {
        const cx = 226 + shift + pointerX * 4,
            cy = 64 + pointerY * 3,
            r = 39;
        ctx.globalAlpha = 0.46;
        for (let i = 0; i < 112; i++) {
            const a = (i / 112) * TAU;
            rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, '#ffa06a');
        }
        for (let lat = -72; lat <= 72; lat += 12) {
            const a = (lat / 180) * Math.PI;
            for (let lon = 0; lon < 360; lon += 12) {
                const b = (lon / 180) * Math.PI + t * 0.17;
                const z = Math.cos(a) * Math.cos(b);
                if (z < 0) continue;
                const x = Math.cos(a) * Math.sin(b),
                    y = Math.sin(a);
                const land =
                    Math.sin(lon * 0.083 + lat * 0.11) + Math.cos(lon * 0.045 - lat * 0.22) > 0.29;
                ctx.globalAlpha = (land ? 0.67 : 0.29) * (0.44 + 0.54 * z);
                rect(cx + x * r, cy + y * r, land ? 2 : 1, land ? 2 : 1, accent[selected]);
            }
        }
        for (let i = 0; i < 55; i++) {
            const a = (i / 55) * TAU,
                x = Math.cos(a) * 48,
                y = Math.sin(a) * 10;
            ctx.globalAlpha = 0.2 + (Math.sin(a + t * 0.9) > 0.75 ? 0.38 : 0);
            rect(cx + x * 0.93 - y * 0.34, cy + x * 0.27 + y * 0.72, 1, 1, '#ffb67e');
        }
        const a = t * 0.7;
        rect(cx + Math.cos(a) * 45, cy + Math.sin(a) * 11 + Math.cos(a) * 14, 3, 3, '#ffe5bf');
        ctx.globalAlpha = 1;
    }

    function motif(t: number) {
        const x = 56 + shift + pointerX * 5,
            y = 54 + Math.sin(t * 1.35) * 5 + pointerY * 3;
        rect(x - 9, y - 9, 46, 46, '#2b1519');
        rect(x - 9, y - 9, 18, 1, '#d68155');
        rect(x - 9, y - 9, 1, 18, '#d68155');
        rect(x + 18, y + 36, 19, 1, '#af5a40');
        rect(x + 36, y + 18, 1, 19, '#af5a40');
        const sprite = sprites[selected];
        for (let row = 0; row < sprite.length; row++) {
            for (let col = 0; col < sprite[row].length; col++) {
                if (sprite[row][col] === '#') {
                    rect(x + col * 2.15 + 1, y + row * 2.15 + 1, 2, 2, '#9f4b39');
                    rect(x + col * 2.15, y + row * 2.15, 2, 2, accent[selected]);
                }
            }
        }
    }

    function cabin(t: number) {
        const x = 111 + shift,
            y = 105,
            width = 113;
        rect(x + 13, y + 33, 99, 53, '#6a392a');
        rect(x + 77, y + 33, 35, 53, '#4f2c29');
        rect(x + 12, y + 36, 5, 50, '#d48a58');
        for (let i = 0; i < 9; i++) {
            rect(x + 17, y + 40 + i * 5, 94, 1, i % 2 === 0 ? '#4a2a27' : '#8c5138');
        }
        const roofHeight = 32;
        rect(x + 85, y - 15, 12, 39, '#613632');
        rect(x + 83, y - 16, 16, 5, '#c09372');
        rect(x + 88, y - 12, 9, 27, '#4c2929');
        for (let row = 0; row < roofHeight; row++) {
            const start = x + Math.floor((roofHeight - row) * 1.7) - 7;
            const end = x + width - Math.floor((roofHeight - row) * 1.31) + 10;
            rect(
                start,
                y + row,
                end - start,
                1,
                row < 7 ? '#f2c9a8' : row < 12 ? '#e0ad88' : row < 19 ? '#bf7457' : '#82483b',
            );
            if (row % 3 === 0) rect(start, y + row, Math.min(end - start, 12), 2, '#ffdbb8');
            if (row >= 19) rect(end - 19, y + row, 19, 1, '#68372f');
        }
        rect(x - 7, y + 32, width + 17, 4, '#cb906c');
        rect(x - 9, y + 32, width + 21, 2, '#f0c5a1');
        rect(x - 3, y + 38, width + 11, 3, '#301c1d');
        rect(x + 45, y + 59, 18, 26, '#26171a');
        rect(x + 47, y + 58, 16, 3, '#b96940');
        rect(x + 60, y + 70, 2, 2, '#ffb46f');
        rect(x + 24, y + 81, 62, 3, '#4d2b27');
        const glow = Math.sin(t * 1.3) * 0.07 + 0.91;
        for (const [wx, wy] of [
            [x + 22, y + 51],
            [x + 82, y + 50],
        ]) {
            ctx.globalAlpha = 0.17 * glow;
            rect(wx - 5, wy - 5, 25, 25, '#f4953a');
            ctx.globalAlpha = 1;
            rect(wx - 1, wy - 1, 17, 17, '#321c1b');
            rect(wx + 1, wy + 1, 13, 13, glow > 0.88 ? '#ffbb74' : '#eda461');
            rect(wx + 3, wy + 2, 9, 4, '#ffe3a3');
            rect(wx + 7, wy, 2, 15, '#5a3024');
            rect(wx, wy + 8, 15, 2, '#5a3024');
        }
        rect(x + 2, y + 86, 122, 3, '#362628');
        rect(x + 12, y + 86, 110, 2, '#e2bfa0');
        for (let i = 0; i < 5; i++) {
            const u = (t * 0.15 + i / 5) % 1;
            ctx.globalAlpha = (1 - u) * 0.55;
            const sx = x + 92 + u * 18 + Math.sin(u * 6 + t) * 3,
                sy = y - 17 - u * 32;
            rect(sx, sy, 4 + Math.floor(u * 6), 3, '#d39576');
            rect(sx + 2, sy - 2, 4, 2, '#e6b492');
        }
        ctx.globalAlpha = 1;
    }

    function worker(t: number) {
        const x = 93 + shift + Math.sin(t * 0.4) * 34,
            y = 196 + Math.cos(t * 0.55) * 2,
            step = Math.floor(t * 4) % 2;
        rect(x - 4, y + 11, 15, 2, '#6d564a');
        rect(x + 1, y - 12, 7, 3, '#421f21');
        rect(x + 2, y - 9, 5, 4, '#e5af85');
        rect(x, y - 5, 9, 7, '#5b332b');
        rect(x - 1, y - 5, 10, 2, '#ff884f');
        rect(x - 2, y - 1, 4, 2, '#c26144');
        rect(x + 6, y - 2, 7, 6, '#b6704d');
        rect(x + 9, y - 2, 1, 6, '#ffb773');
        rect(x + 1 + step * 2, y + 2, 3, 7, '#36282a');
        rect(x + 5 - step * 2, y + 2, 3, 8, '#3e2d2b');
    }

    function robot(t: number) {
        const x = 267 + shift + Math.sin(t * 0.9) * 15,
            y = 197 + Math.sin(t * 2) * 2;
        rect(x - 5, y + 5, 16, 2, '#634b43');
        rect(x - 4, y - 8, 16, 10, '#633f33');
        rect(x - 2, y - 7, 12, 7, '#d39161');
        rect(x, y - 5, 2, 2, '#ffe4ac');
        rect(x + 6, y - 5, 2, 2, '#ffe4ac');
        rect(x + 3, y - 12, 1, 4, '#c7885e');
        rect(x + 3, y - 13, 2, 1, '#ffc58c');
        rect(x - 2, y + 1, 3, 4, '#3b2929');
        rect(x + 7, y + 1, 3, 4, '#3b2929');
    }

    // A single, slow burst in the open sky above the roof.
    function midnightFirework(t: number) {
        const age = ((t + 0.7) % 5.5) / 2.4;
        if (age >= 1) return;
        const radius = 30 * (1 - (1 - age) ** 2);
        const glow = Math.sin(Math.PI * age) * 0.68;
        const x = shift + 143;
        const y = 44 + 15 * age ** 2;
        for (let i = 0; i < 16; i++) {
            const angle = (TAU * i) / 16;
            const distance = radius * (i % 2 ? 1 : 0.72);
            const dx = Math.cos(angle) * distance;
            const dy = Math.sin(angle) * distance;
            ctx.globalAlpha = glow * 0.52;
            rect(x + dx * 0.84, y + dy * 0.84, 1, 1, '#ff9857');
            ctx.globalAlpha = glow;
            rect(x + dx, y + dy, 2, 2, '#ffcf89');
        }
        ctx.globalAlpha = 1;
    }

    function themedProps(t: number) {
        if (selected === 1) {
            const x = 259 + shift,
                y = 194;
            pine(ctx, x, y, 49, '#512e2c', '#673d31', true);
            for (let i = 0; i < 15; i++) {
                const row = Math.floor(i / 3),
                    side = (i % 3) - 1;
                const light = Math.sin(t * 2.35 + i * 2.1);
                ctx.globalAlpha = 0.8 + 0.2 * light;
                const color = light > 0.75 ? '#ffe3af' : accent[selected];
                rect(x + side * (4 + row * 2), y - 37 + row * 7 + (i % 3), 2, 2, color);
            }
            ctx.globalAlpha = 1;
            rect(x - 1, y - 50, 3, 4, '#fff0c2');
            rect(x - 3, y - 48, 7, 1, '#ffad6e');
        } else if (selected === 2) {
            for (const [dx, dy, w, h] of [
                [238, 189, 12, 11],
                [250, 194, 16, 13],
                [267, 190, 11, 11],
            ]) {
                const x = dx + shift,
                    y = dy + Math.round(Math.sin(t * 1.65 + dx));
                rect(x, y, w, h, '#9f3b2b');
                rect(x, y + 3, w, 2, '#f89348');
                const ribbon = x + Math.floor(w / 2);
                rect(ribbon, y, 2, h, '#ffb169');
                rect(x - 1, y - 1, w + 2, 3, '#d75436');
                ctx.globalAlpha = Math.max(0, Math.sin(t * 1.7 + dx * 0.15)) ** 8;
                rect(ribbon - 2, y + 3, 6, 1, '#fff0c2');
                rect(ribbon, y + 1, 1, 6, '#fff0c2');
                ctx.globalAlpha = 1;
            }
        } else if (selected === 3) {
            robot(t);
            for (let i = 0; i < 9; i++) {
                const ray = (t * 0.42 + i / 9) % 1;
                ctx.globalAlpha = (1 - ray) * 0.7;
                const x = 252 + shift + ray * 31,
                    y = 197 + i * 2 + Math.sin((t + i) * 2);
                rect(x, y, 2, 1, '#ffc58c');
            }
            ctx.globalAlpha = 1;
        } else {
            for (let i = 0; i < 3; i++) {
                const a = t * 0.3 + (i * TAU) / 3,
                    x = 245 + shift + Math.sin(a) * 18,
                    y = 164 + Math.cos(a) * 14;
                rect(x - 2, y, 5, 1, '#ffdead');
                rect(x, y - 2, 1, 5, '#ffce99');
            }
        }
    }

    function draw(t: number) {
        pointerX += (aimX - pointerX) * 0.12;
        pointerY += (aimY - pointerY) * 0.12;
        ctx.drawImage(terrain, 0, 0);
        for (const [x, y, phase, large] of stars) {
            const blink = Math.sin(t * 1.9 + phase);
            ctx.globalAlpha = 0.3 + 0.45 * Math.max(0, blink);
            rect(x + pointerX * 2, y + pointerY * 2, large ? 2 : 1, large ? 2 : 1, '#ffce99');
            if (large && blink > 0.72) {
                ctx.globalAlpha = 0.56;
                rect(x - 1, y + 1, 4, 1, '#eda465');
                rect(x + 1, y - 1, 1, 4, '#ffce99');
            }
        }
        ctx.globalAlpha = 1;
        if (selected === 3) midnightFirework(t);
        floatingGlobe(t);
        motif(t);
        cabin(t);
        worker(t);
        themedProps(t);
        for (const [x, y, s, phase, size] of flakes) {
            const px = (((x + Math.sin(t * 0.5 + phase) * 8 + t * 0.8) % W) + W) % W;
            const py = (y + t * s) % H;
            ctx.globalAlpha = size === 2 ? 0.6 : 0.34;
            rect(px, py, size, size, py > 142 ? '#ffe6c7' : '#eec7a4');
        }
        for (const [offset, u0, phase] of embers) {
            const u = (u0 + t * 0.24) % 1;
            const x = 202 + shift + offset + Math.sin(u * 5 + phase) * 14;
            const y = 216 - u * 119;
            ctx.globalAlpha = (1 - u) * 0.78;
            rect(x, y, u < 0.26 ? 2 : 1, u < 0.26 ? 2 : 1, accent[selected]);
        }
        ctx.globalAlpha = 1;
    }

    let frame: number | null = null;
    let last = 0;
    let time = 0;

    function animate(now: number) {
        // Limit pixel animation to roughly 30 fps.
        if (now - last >= 31) {
            time += Math.min((now - last) / 1000, 0.067);
            last = now;
            draw(time);
        }
        frame = requestAnimationFrame(animate);
    }

    function updateMotion() {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        if (document.hidden) return;
        if (reduced.matches) {
            resetPointer();
            pointerX = 0;
            pointerY = 0;
        }
        draw(time);
        if (!reduced.matches) {
            last = performance.now();
            frame = requestAnimationFrame(animate);
        }
    }

    function handlePointer(event: PointerEvent) {
        if (reduced.matches || event.pointerType === 'touch') return;
        aimX = (event.clientX / window.innerWidth) * 2 - 1;
        aimY = (event.clientY / window.innerHeight) * 2 - 1;
    }

    function resetPointer() {
        aimX = 0;
        aimY = 0;
    }

    reduced.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateMotion);
    window.addEventListener('pointermove', handlePointer);
    document.addEventListener('mouseleave', resetPointer);
    updateMotion();

    return {
        setScene(index: number) {
            if (index === selected || !sprites[index]) return;
            selected = index;
            if (!document.hidden) draw(time);
        },
        dispose() {
            if (frame !== null) cancelAnimationFrame(frame);
            reduced.removeEventListener('change', updateMotion);
            document.removeEventListener('visibilitychange', updateMotion);
            window.removeEventListener('pointermove', handlePointer);
            document.removeEventListener('mouseleave', resetPointer);
        },
    };
}
