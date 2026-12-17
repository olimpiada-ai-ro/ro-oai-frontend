import { Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
    $isCodeBlockNode,
    CodeBlockNode,
    createRootEditorSubscription$,
    lexical,
    realmPlugin,
} from '@mdxeditor/editor';

/** A line that the shortcut turns into a block of code begins with the three signs. */
const SIGNS = /^[ \t]*`{3}/;

/** The line with the cursor when it begins with the signs, and what stands behind the cursor. */
function $lineOfTheShortcut() {
    const selection = lexical.$getSelection();
    if (!lexical.$isRangeSelection(selection)) return null;

    const line = selection.anchor.getNode().getTopLevelElement();
    const text = line?.getTextContent() ?? '';
    return line && SIGNS.test(text)
        ? { key: line.getKey(), rest: text.slice(selection.anchor.offset) }
        : null;
}

/** Goes on writing in the block: the rest of the line becomes its code, and it gets the cursor. */
function continueIn(editor: lexical.LexicalEditor, key: string, rest: string) {
    const block = editor.getEditorState().read(() => lexical.$getNodeByKey(key));
    const element = editor.getElementByKey(key);
    if (!$isCodeBlockNode(block) || !element) return;

    if (rest) {
        EditorView.findFromDOM(element)?.dispatch({
            changes: { from: 0, insert: rest },
            annotations: Transaction.addToHistory.of(false), // undo must not take the text away
        });
    }
    block.select();
}

/**
 * The shortcut that turns a line into a block of code. MDXEditor asks the copy of the block that it
 * made itself to take the cursor, but every change beside a block makes a new copy. So when nothing
 * stood below the line, the cursor never came, and what was typed next went into the text above.
 * It also dropped what stood behind the cursor in that line.
 */
export const codeShortcutPlugin = realmPlugin({
    init(realm) {
        realm.pub(createRootEditorSubscription$, (editor) =>
            editor.registerMutationListener(CodeBlockNode, (mutations, { prevEditorState }) => {
                const made = [...mutations.keys()].filter(
                    (key) => mutations.get(key) === 'created',
                );
                const line = made.length ? prevEditorState.read($lineOfTheShortcut) : null;
                // The shortcut makes the block out of the line, which is gone then.
                if (!line || editor.getEditorState().read(() => lexical.$getNodeByKey(line.key))) {
                    return;
                }
                // The code editor of the block is on the page a moment later.
                setTimeout(() => continueIn(editor, made[0], line.rest));
            }),
        );
    },
});
