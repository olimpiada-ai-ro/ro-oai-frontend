import { truncateText } from '@/lib/seo/config';

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    bdquo: '„',
    laquo: '«',
    raquo: '»',
};

function decodeEntity(entity: string, code: string): string {
    if (code.startsWith('#')) {
        const isHex = code[1]?.toLowerCase() === 'x';
        const value = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        return Number.isInteger(value) && value > 0 && value <= 0x10ffff
            ? String.fromCodePoint(value)
            : ' ';
    }

    return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
}

/**
 * Plain-text meta description from rendered page HTML: scripts and tags removed, common
 * entities decoded, whitespace collapsed and the result cut to the SEO length.
 */
export function htmlToDescription(html: string, maxLength = 155): string {
    const text = html
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, decodeEntity)
        .replace(/\s+/g, ' ')
        .trim();

    return truncateText(text, maxLength);
}
