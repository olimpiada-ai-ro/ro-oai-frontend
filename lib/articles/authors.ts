import type { ArticleAuthor } from '@/lib/articles/types';
import { looksLikeEmail } from '@/lib/privacy/email';

const DEFAULT_AUTHOR_NAME = 'Contributor';

export function getArticleAuthorName(
    author: ArticleAuthor,
    fallback = DEFAULT_AUTHOR_NAME,
): string {
    // Never show an email as an author name, even from an older cached response.
    const displayName = author.displayName?.trim();
    if (displayName && !looksLikeEmail(displayName)) return displayName;

    const username = author.username?.trim();
    if (username && !looksLikeEmail(username)) return username;

    return fallback;
}
