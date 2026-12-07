/**
 * The texts of a profile are one short line each (R-12): contestants kept code in their
 * profiles and copied it during rounds. The backend has the same limits and saves every
 * text on one line.
 */
export const PROFILE_NAME_MAX_LENGTH = 64;
export const PROFILE_LOCATION_MAX_LENGTH = 100;
export const PROFILE_WEBSITE_MAX_LENGTH = 200;
export const PROFILE_GITHUB_MAX_LENGTH = 100;

// JavaScript's \s leaves out NEL (U+0085), which Java counts as a space.
const LINE_BREAKS = /[\r\n\t\v\f\u0085\u2028\u2029]/g;
const SPACES = /[\s\u0085]+/g;

/** While typing: a line break becomes a space, so the text stays on one line. */
export function keepOnOneLine(value: string): string {
    return value.replace(LINE_BREAKS, ' ');
}

/** While typing an address or a username, which never has a space. */
export function withoutSpaces(value: string): string {
    return value.replace(SPACES, '');
}

/** The text as the backend saves it: runs of spaces and line breaks become one space. */
export function toOneLine(value: string): string {
    return value.replace(SPACES, ' ').trim();
}

/** At most `max` UTF-16 units, without leaving half of an emoji at the end. */
export function cutAt(value: string, max: number): string {
    if (value.length <= max) return value;

    let end = max;
    const lastCodeUnit = value.charCodeAt(end - 1);
    if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
        end -= 1;
    }

    return value.slice(0, end).trimEnd();
}
