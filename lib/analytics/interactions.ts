/**
 * Two kinds of interaction that are reported for every page without the page doing
 * anything: clicks on elements marked with `data-track`, and how far down a page was read.
 *
 * Marking an element is all it takes to have its clicks counted, in a server component
 * too:
 *
 *     <Link href="/problems" data-track="hero_start_practice">…</Link>
 *
 * `data-track` is the name of the element, chosen by whoever marks it: short, in
 * snake_case, the same in every language. `data-track-value` adds what it is about (a
 * problem's id), and `data-track-section` on the element or on anything around it says
 * where on the page it sits; without one, the landmark around the element is used
 * (`header`, `nav`, `main`, `aside`, `footer`).
 *
 * The text of the element is never read: a link's text can be somebody's name.
 */

/** How far down a page counts as a step worth reporting, in percent. */
export const SCROLL_DEPTH_STEPS = [25, 50, 75, 90] as const;

export interface TrackedClick {
    elementId: string;
    elementValue?: string;
    elementSection?: string;
    /** `link` for an element that leads somewhere, `button` for one that does something. */
    elementType: 'link' | 'button';
    /** For a link to another site: the site, without the path. */
    linkDomain?: string;
}

const LANDMARKS = ['header', 'nav', 'main', 'aside', 'footer'];

function closestSection(element: Element): string | undefined {
    const marked = element.closest('[data-track-section]');
    const named = marked?.getAttribute('data-track-section');
    if (named) return named;

    for (let node: Element | null = element; node; node = node.parentElement) {
        const tag = node.tagName.toLowerCase();
        if (LANDMARKS.includes(tag)) return tag;
    }
    return undefined;
}

/**
 * What a click was on, when it was on (or inside) an element marked with `data-track`;
 * `null` for any other click.
 */
export function describeTrackedClick(
    target: EventTarget | null,
    currentHost: string,
): TrackedClick | null {
    if (!target || typeof (target as Element).closest !== 'function') return null;

    const element = (target as Element).closest('[data-track]');
    const elementId = element?.getAttribute('data-track')?.trim();
    if (!element || !elementId) return null;

    const link = element.closest('a[href]');
    const click: TrackedClick = {
        elementId,
        elementType: link ? 'link' : 'button',
    };

    const value = element.getAttribute('data-track-value')?.trim();
    if (value) click.elementValue = value;

    const section = closestSection(element);
    if (section) click.elementSection = section;

    const href = link?.getAttribute('href');
    if (href && /^https?:\/\//i.test(href)) {
        try {
            const host = new URL(href).host;
            if (host && host !== currentHost) click.linkDomain = host;
        } catch {
            // Not an address: nothing to add.
        }
    }

    return click;
}

/**
 * The steps of `SCROLL_DEPTH_STEPS` that the page has just been scrolled past, given the
 * ones already reported for it. A page that fits in the window has nothing to scroll and
 * reports nothing.
 */
export function newScrollDepthSteps(
    position: { scrollTop: number; viewportHeight: number; documentHeight: number },
    alreadyReported: ReadonlySet<number>,
): number[] {
    const scrollable = position.documentHeight - position.viewportHeight;
    if (scrollable <= 0) return [];

    const percent = Math.min(100, Math.max(0, (position.scrollTop / scrollable) * 100));
    return SCROLL_DEPTH_STEPS.filter((step) => percent >= step && !alreadyReported.has(step));
}
