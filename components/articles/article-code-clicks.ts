import { foldable } from '@codemirror/language';
import { EditorView } from '@codemirror/view';

/** Beside the code in its block: the line numbers and fold arrows, the edges, the row above. */
const BESIDE_THE_CODE =
    ".cm-gutters, .cm-gutters *, [class*='codeMirrorWrapper'], [class*='codeMirrorToolbar']";

/** Where the cursor goes after a click beside the code. Null leaves it where it was in the code. */
function cursorAfter(view: EditorView, target: Element, { clientX: x, clientY: y }: MouseEvent) {
    if (target.closest("[class*='codeMirrorToolbar']")) return null;
    if (!target.closest('.cm-foldGutter')) return view.posAtCoords({ x, y }, false);

    // A cursor in the part that this arrow folds would be hidden with it: it goes in front of it.
    const line = view.lineBlockAtHeight(y - view.documentTop);
    const part = foldable(view.state, line.from, line.to);
    const { head } = view.state.selection.main;
    return part && head > part.from && head < part.to ? part.from : null;
}

/**
 * Takes a click beside the code to the code: a click on a line number to that line. Otherwise the
 * article around the block would take the focus, and what is typed next would be lost.
 * Returns whether the click was one.
 */
export function takeClickToTheCode(block: HTMLElement, event: MouseEvent): boolean {
    const { target } = event;
    if (!(target instanceof Element) || !target.matches(BESIDE_THE_CODE)) return false;
    const view = EditorView.findFromDOM(block);
    if (!view) return false;

    const cursor = cursorAfter(view, target, event);
    if (cursor !== null) view.dispatch({ selection: { anchor: cursor } });
    view.focus();
    return true;
}
