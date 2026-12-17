/**
 * How an event's properties are written when they leave the site: the same names and the
 * same kinds of value for Google Analytics and for Tag Manager, so that a parameter is
 * called one thing wherever somebody looks for it.
 */

/** Google Analytics' limit for the name of a parameter. */
const MAX_NAME_LENGTH = 40;
/** Google Analytics' limit for a text value. */
const MAX_TEXT_LENGTH = 100;

/** `problemId` and `problem-id` become `problem_id`. */
export function toParameterName(name: string): string {
    return name
        .replace(/([A-Z])/g, '_$1')
        .toLowerCase()
        .replace(/^_/, '')
        .replace(/[^a-z0-9_]/g, '_')
        .substring(0, MAX_NAME_LENGTH);
}

/**
 * A value Google Analytics can keep: a text of at most 100 characters, a number or a
 * boolean. A list becomes its items joined by commas, a date its ISO form, any other
 * object its JSON. `undefined` means: leave the parameter out.
 */
export function toParameterValue(value: unknown): string | number | boolean | undefined {
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string') return value.substring(0, MAX_TEXT_LENGTH);
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    if (typeof value === 'boolean') return value;
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) {
        return value
            .filter((item) => item !== null && item !== undefined)
            .map((item) => (typeof item === 'object' ? JSON.stringify(item) : String(item)))
            .join(',')
            .substring(0, MAX_TEXT_LENGTH);
    }
    if (typeof value === 'object') {
        try {
            return JSON.stringify(value).substring(0, MAX_TEXT_LENGTH);
        } catch {
            return undefined;
        }
    }
    return String(value).substring(0, MAX_TEXT_LENGTH);
}

/**
 * The properties of an event as parameters. `timestamp` is left out: both tools stamp
 * every event themselves, and a second timestamp only takes the place of a parameter
 * that says something.
 */
export function toParameters(
    properties: Record<string, unknown>,
): Record<string, string | number | boolean> {
    const parameters: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(properties)) {
        if (key === 'timestamp') continue;
        const converted = toParameterValue(value);
        if (converted !== undefined) parameters[toParameterName(key)] = converted;
    }
    return parameters;
}
