import { createRootEditorSubscription$, editorInFocus$, lexical } from '@mdxeditor/editor';
import { describe, expect, it } from 'vitest';

import { cellToolsPlugin } from '@/components/articles/article-cell-tools';

/** The plugin given to an article's editor, with a table cell's editor inside it. */
function articleWithCell() {
    const published: unknown[] = [];
    let subscribe: (editor: lexical.LexicalEditor) => () => void = () => () => {};
    const realm = {
        pub: (cell: unknown, value: never) => {
            if (cell === createRootEditorSubscription$) subscribe = value;
            if (cell === editorInFocus$) published.push(value);
        },
    };
    cellToolsPlugin().init?.(realm as never);

    const article = lexical.createEditor({
        namespace: 'article',
        onError: (error) => {
            throw error;
        },
    });
    const cell = lexical.createEditor({
        namespace: 'cell',
        parentEditor: article,
        onError: (error) => {
            throw error;
        },
    });
    subscribe(article);
    return { article, cell, published };
}

describe('the toolbar in a table cell', () => {
    it('shows the tools of text when the cell takes the cursor', () => {
        const { cell, published } = articleWithCell();

        cell.dispatchCommand(lexical.SELECTION_CHANGE_COMMAND, undefined);

        expect(published).toEqual([
            { editorType: 'lexical', rootNode: expect.anything(), editorRef: cell },
        ]);
    });

    // The editors of the article hear the selection after it, as MDXEditor's own listener does.
    it('lets the others hear the selection of the cell too', () => {
        const { article, cell } = articleWithCell();
        let heard = false;
        article.registerCommand(
            lexical.SELECTION_CHANGE_COMMAND,
            () => (heard = true),
            lexical.COMMAND_PRIORITY_EDITOR,
        );

        cell.dispatchCommand(lexical.SELECTION_CHANGE_COMMAND, undefined);

        expect(heard).toBe(true);
    });
});
