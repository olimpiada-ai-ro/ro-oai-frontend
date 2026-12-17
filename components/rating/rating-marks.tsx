import { ratingTitleColor, ratingTitleIndex, type RatingTitle } from '@/lib/rating';

/** A five-pointed star centred on (cx, cy). */
function starPath(cx: number, cy: number, radius: number): string {
    let path = '';
    for (let point = 0; point < 10; point++) {
        const angle = -Math.PI / 2 + (point * Math.PI) / 5;
        const r = point % 2 === 0 ? radius : radius * 0.44;
        path += `${point === 0 ? 'M' : 'L'}${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;
    }
    return `${path}Z`;
}

/**
 * How a title is drawn: one to three squares for the first three titles, one or two
 * diamonds for the next two, one to three stars for the masters.
 */
export function ratingMarkShape(title: RatingTitle): {
    shape: 'square' | 'diamond' | 'star';
    count: number;
} {
    const index = ratingTitleIndex(title);
    if (index < 3) return { shape: 'square', count: index + 1 };
    if (index < 5) return { shape: 'diamond', count: index - 2 };
    return { shape: 'star', count: index - 4 };
}

/** How wide a title's marks are drawn at a size, for laying text out next to them. */
export function ratingMarksWidth(title: RatingTitle, size = 10): number {
    const { count } = ratingMarkShape(title);
    return count * size + (count - 1) * Math.max(1.5, size / 5);
}

/**
 * A title's mark (task RT-02). The shape and the number of marks tell the titles apart
 * without colour; the colour only adds to them. Decorative by itself: put the title's
 * name next to it or in a label.
 */
export function RatingMarks({
    title,
    size = 10,
    color,
    className,
    x,
    y,
}: {
    title: RatingTitle;
    /** The height of one mark, in pixels. */
    size?: number;
    /** Overrides the title's colour, for a mark on a filled background. */
    color?: string;
    className?: string;
    /** A position, for a mark drawn inside another SVG such as a chart. */
    x?: number;
    y?: number;
}) {
    const { shape, count } = ratingMarkShape(title);
    const gap = Math.max(1.5, size / 5);
    const width = ratingMarksWidth(title, size);
    return (
        <svg
            x={x}
            y={y}
            width={width}
            height={size}
            viewBox={`0 0 ${width} ${size}`}
            fill={color ?? ratingTitleColor(title)}
            aria-hidden="true"
            focusable="false"
            className={className}
            data-rating-mark={shape}
            data-rating-mark-count={count}
            style={{ flex: 'none' }}
        >
            {Array.from({ length: count }, (_, i) => {
                const x = i * (size + gap);
                if (shape === 'square') {
                    return <rect key={i} x={x + 1} y={1} width={size - 2} height={size - 2} />;
                }
                if (shape === 'diamond') {
                    const half = size / 2;
                    return (
                        <path
                            key={i}
                            d={`M${x + half} 0L${x + size} ${half}L${x + half} ${size}L${x} ${half}Z`}
                        />
                    );
                }
                return <path key={i} d={starPath(x + size / 2, size / 2 + 0.4, size / 2 + 0.6)} />;
            })}
        </svg>
    );
}
