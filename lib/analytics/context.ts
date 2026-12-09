/**
 * What every analytics event says about where and for whom it happened.
 *
 * A component that reports an action knows the action: which problem, which tab. It does
 * not know the page it sits on or who is signed in, and it should not have to. The
 * analytics provider keeps this context current as the visitor moves through the site,
 * and the tracker adds it to every event it sends.
 */

export interface EventContext {
    /** The address of the page, with its locale and without its query string. */
    pagePath?: string;
    /**
     * The kind of page: its address with the locale removed and every changing part
     * replaced by its name, `/problems/[id]` for `/ro/problems/77`. The same for every
     * problem, so reports can add up "all problem pages".
     */
    pageTemplate?: string;
    /** The section of the site the page belongs to: `problems`, `competitions`, `home`. */
    contentGroup?: string;
    /** The language the site is shown in. */
    locale?: string;
    /** Whether somebody is signed in. */
    isAuthenticated?: boolean;
    /**
     * The account id of the signed-in user. Never a name, a username or an email address:
     * Google Analytics forbids personal data, and the id says nothing by itself.
     */
    userId?: string;
}

let current: EventContext = {};

/** Replaces the parts of the context that are given; `undefined` removes a part. */
export function setEventContext(next: Partial<EventContext>): void {
    const merged: EventContext = { ...current, ...next };
    for (const key of Object.keys(merged) as Array<keyof EventContext>) {
        if (merged[key] === undefined) delete merged[key];
    }
    current = merged;
}

/** The context as it is now. A copy: changing it changes nothing. */
export function getEventContext(): EventContext {
    return { ...current };
}

/** Forgets everything, for tests and for a tracker that is reset. */
export function resetEventContext(): void {
    current = {};
}

type RouteParams = Record<string, string | string[] | undefined>;

function decodeSegment(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

/**
 * The kind of page an address is (see `EventContext.pageTemplate`), from the address and
 * the route's parameters as Next.js reports them.
 *
 * The route itself is not known here, only its parameters in order, so the address is
 * read from its end: a changing part comes after the fixed part that introduces it
 * (`/problems/[id]`), and read this way a user called "profile" at `/profile/profile` is
 * still told from the section. Each parameter is used once, so an address that repeats a
 * value (`/countries/ro/counties/ro`) gets both names right. The locale is dropped: it is
 * reported on its own.
 */
export function getPageTemplate(pathname: string, params: RouteParams = {}): string {
    const segments = pathname.split('/').filter(Boolean).map(decodeSegment);
    const pending = Object.entries(params).filter(
        (entry): entry is [string, string | string[]] => entry[1] !== undefined,
    );

    const template: string[] = [];
    let index = segments.length - 1;
    while (index >= 0) {
        const last = pending[pending.length - 1];
        if (last) {
            const [name, value] = last;
            if (Array.isArray(value)) {
                const from = index - value.length + 1;
                const parts = value.map(decodeSegment);
                if (
                    parts.length > 0 &&
                    from >= 0 &&
                    parts.every((part, offset) => part === segments[from + offset])
                ) {
                    pending.pop();
                    template.unshift(`[...${name}]`);
                    index = from - 1;
                    continue;
                }
            } else if (decodeSegment(value) === segments[index]) {
                pending.pop();
                // The locale is a part of every address and says nothing about the page.
                if (name !== 'locale') template.unshift(`[${name}]`);
                index -= 1;
                continue;
            }
        }
        template.unshift(segments[index]);
        index -= 1;
    }

    return `/${template.join('/')}`;
}

/** The section of the site a page template belongs to: its first part, or `home`. */
export function getContentGroup(pageTemplate: string): string {
    const first = pageTemplate.split('/').filter(Boolean)[0];
    if (!first) return 'home';
    return first.startsWith('[') ? 'other' : first;
}
