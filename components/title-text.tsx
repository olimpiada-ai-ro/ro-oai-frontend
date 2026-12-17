import { Fragment } from 'react';

import { splitTitleUnits, type TitleUnit } from '@/lib/title-typography';

/**
 * A title's text, with the pieces that must stay together kept on one line: a word with
 * a hyphen is never split at it, and a number or a dash never opens a line alone
 * (see `lib/title-typography.ts`). The text itself is unchanged, for readers and for
 * search engines alike.
 */
export function TitleText({ text, units }: { text: string; units?: TitleUnit[] }) {
    const parts = units ?? splitTitleUnits(text);

    // The common case needs no extra element.
    if (!parts.some((part) => part.nowrap)) return <>{text}</>;

    return (
        <>
            {parts.map((part, index) => (
                <Fragment key={index}>
                    {index > 0 ? ' ' : null}
                    {part.nowrap ? (
                        <span className="whitespace-nowrap">{part.text}</span>
                    ) : (
                        part.text
                    )}
                </Fragment>
            ))}
        </>
    );
}
