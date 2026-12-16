import { languages } from '@codemirror/language-data';
import { StateEffect } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';

/**
 * Gives the code of a block the colours, indents and brackets of its language once the file of
 * that language has arrived. MDXEditor would build the whole code editor only then, and until then
 * a block had no place for the cursor: a new block did not get it, nor one whose language was just
 * changed, and what was typed next went into the article or was lost.
 *
 * The language is read from the block around the editor (`data-code-language`).
 */
export const codeLanguage = ViewPlugin.define((view) => {
    const name = view.dom.closest<HTMLElement>('[data-code-language]')?.dataset.codeLanguage ?? '';
    // The library's own lookup, so that every block keeps the language it had.
    const description = name
        ? languages.find(
              (language) =>
                  language.name === name ||
                  language.alias.includes(name) ||
                  language.extensions.includes(name),
          )
        : undefined;
    let current = true;

    void description?.load().then(
        (support) => {
            if (current) view.dispatch({ effects: StateEffect.appendConfig.of(support) });
        },
        // Without the file the code stays as it is, only without colours.
        () => undefined,
    );

    return {
        destroy() {
            current = false;
        },
    };
});
