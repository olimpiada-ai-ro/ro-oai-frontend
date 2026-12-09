/**
 * Page titles for page views.
 *
 * On a client-side navigation the route changes first and the page's `<title>` follows
 * (metadata is streamed, and a page whose metadata needs the API gets it later still).
 * A page view sent at the moment of the route change is therefore filed under the
 * previous page's title. `whenTitleSettles` waits for the new one.
 */

/** Longest wait for a new title. Two pages can also simply share a title. */
export const TITLE_SETTLE_TIMEOUT_MS = 1500;

/**
 * Calls `onSettled` exactly once: at once when the document's title already differs from
 * `previousTitle` (or there is no previous page), otherwise as soon as it changes, and at
 * the latest after `timeoutMs` or when the visitor leaves the page.
 *
 * @param previousTitle the title the last page view was sent with; null for the first
 * @returns a function that stops waiting without calling `onSettled`
 */
export function whenTitleSettles(
    previousTitle: string | null,
    onSettled: () => void,
    timeoutMs: number = TITLE_SETTLE_TIMEOUT_MS,
): () => void {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
        onSettled();
        return () => {};
    }

    if (previousTitle === null || document.title !== previousTitle) {
        onSettled();
        return () => {};
    }

    let done = false;
    let observer: MutationObserver | null = null;
    let timer: number | undefined;

    const stop = () => {
        done = true;
        observer?.disconnect();
        if (timer !== undefined) window.clearTimeout(timer);
        window.removeEventListener('pagehide', settle);
    };

    function settle() {
        if (done) return;
        stop();
        onSettled();
    }

    if (typeof MutationObserver !== 'undefined' && document.head) {
        observer = new MutationObserver(() => {
            if (document.title !== previousTitle) settle();
        });
        observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    }
    timer = window.setTimeout(settle, timeoutMs);
    // A visitor who leaves before the title arrives is still counted.
    window.addEventListener('pagehide', settle, { once: true });

    return stop;
}
