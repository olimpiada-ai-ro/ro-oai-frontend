import {
    createRootEditorSubscription$,
    editorInFocus$,
    lexical,
    realmPlugin,
} from '@mdxeditor/editor';

/**
 * The toolbar shows the tools of text in a table cell. A cell has an editor of its own, and
 * MDXEditor switches the toolbar back to the tools of text only for the editor of the article:
 * coming from a block of code, a cell kept the tools of code, without bold, italic or lists.
 * A cell announces its selection to the article as well, so it is heard there, and the toolbar
 * is set as MDXEditor sets it for the article.
 */
export const cellToolsPlugin = realmPlugin({
    init(realm) {
        realm.pub(createRootEditorSubscription$, (article) =>
            article.registerCommand(
                lexical.SELECTION_CHANGE_COMMAND,
                (_, editor) => {
                    editor.getEditorState().read(() => {
                        realm.pub(editorInFocus$, {
                            rootNode: lexical.$getRoot(),
                            editorType: 'lexical',
                            editorRef: editor,
                        });
                    });
                    return false;
                },
                lexical.COMMAND_PRIORITY_LOW,
            ),
        );
    },
});
