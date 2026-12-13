import { formatIdentityLabel, InlineUserName } from '@/components/inline-user-name';
import { getProblemAuthorDisplayName, formatProblemAuthorList } from '@/lib/problem-authors';
import type { ProblemAuthor } from '@/lib/types';

/** Unlinked credits remain ordinary text even when they share an administrator's name. */
export function InlineProblemAuthors({
    authors,
    locale,
    formatNames,
}: {
    authors: ProblemAuthor[];
    locale: string;
    formatNames?: (names: string) => string;
}) {
    const text = formatProblemAuthorList(authors, locale);
    if (!authors.some((author) => author.userId && author.identityPresentation)) {
        return formatNames ? formatNames(text) : text;
    }

    // Keep locale-specific punctuation and conjunctions without joining by display name.
    const credits = authors
        .map((author) => ({ author, name: getProblemAuthorDisplayName(author) }))
        .filter(({ name }) => name);
    let parts;
    try {
        parts = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).formatToParts(
            credits.map(({ name }) => name),
        );
    } catch {
        return formatNames ? formatNames(text) : text;
    }
    let index = 0;
    const names = parts.map(({ type, value }) => {
        if (type === 'literal') return value;
        const { author } = credits[index++];
        return (
            <InlineUserName
                key={index}
                name={value}
                identityPresentation={author.userId ? author.identityPresentation : null}
                surface="AUTHOR"
            />
        );
    });
    return formatIdentityLabel(names, text, formatNames);
}
