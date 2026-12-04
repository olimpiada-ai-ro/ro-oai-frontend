import type { renderCodeBlocks } from '@/lib/render-code-blocks';
import type { renderLatex } from '@/lib/render-latex';

/** A promise carrying its result once it has one, so that it can be read without waiting. */
export type TrackedPromise<T> = Promise<T> & {
    status?: 'pending' | 'fulfilled' | 'rejected';
    value?: T;
};

/**
 * Loads a module once and resolves to what it exports, or to null if it could not be loaded:
 * the HTML is then shown unformatted, and the next caller tries again.
 */
function loadOnce<T>(load: () => Promise<T>): () => TrackedPromise<T | null> {
    let loaded: TrackedPromise<T | null> | null = null;
    return () => {
        if (!loaded) {
            const promise: TrackedPromise<T | null> = load().catch(() => {
                if (loaded === promise) loaded = null;
                return null;
            });
            promise.status = 'pending';
            void promise.then((value) => {
                promise.status = 'fulfilled';
                promise.value = value;
            });
            loaded = promise;
        }
        return loaded;
    };
}

/*
 * KaTeX and highlight.js are loaded on demand, so that only pages that show formulas or code
 * download them, after the page itself (Q-11).
 */

/** The function that formats the LaTeX in HTML, with KaTeX. */
export const loadLatexRenderer: () => TrackedPromise<typeof renderLatex | null> = loadOnce(() =>
    import('@/lib/render-latex').then((module) => module.renderLatex),
);

/** The function that formats fenced code in HTML, with highlight.js. */
export const loadCodeRenderer: () => TrackedPromise<typeof renderCodeBlocks | null> = loadOnce(() =>
    import('@/lib/render-code-blocks').then((module) => module.renderCodeBlocks),
);

// On the server, start loading with the module, so that pages are formatted in their first
// HTML rather than streamed in afterwards.
if (typeof window === 'undefined') {
    void loadLatexRenderer();
    void loadCodeRenderer();
}
