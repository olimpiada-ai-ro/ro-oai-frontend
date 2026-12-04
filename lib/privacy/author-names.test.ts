import { describe, expect, it } from 'vitest';

import { getArticleAuthorName } from '@/lib/articles/authors';
import { formatProblemAuthorNames } from '@/lib/problem-authors';
import { splitDisplayName } from '@/lib/problem-proposals/author-name';
import { buildProblemProposalReadiness } from '@/lib/problem-proposals/readiness';
import { getProfileUrl } from '@/lib/profile-utils';
import { getUserDisplayName } from '@/lib/user-identity';

/** Author and user names shown to other people never contain an email address. */
describe('author and user names never show an email', () => {
    it('formats problem authors without emails', () => {
        expect(
            formatProblemAuthorNames(
                {
                    author: 'ana@example.com MLCompete',
                    authors: [
                        {
                            userId: 'u1',
                            firstName: 'ana@example.com',
                            lastName: 'MLCompete',
                            displayName: 'utilizator-27ffe5e14b',
                        },
                        {
                            userId: null,
                            firstName: 'Ion',
                            lastName: 'Ionescu',
                            displayName: 'Ion Ionescu',
                        },
                    ],
                },
                'en',
            ),
        ).toBe('utilizator-27ffe5e14b and Ion Ionescu');
        expect(formatProblemAuthorNames({ author: 'ana@example.com', authors: [] }, 'ro')).toBe(
            'Participant',
        );
    });

    it('falls back from an email-shaped article author name', () => {
        expect(
            getArticleAuthorName({
                userId: 'u1',
                username: 'ana-pop',
                displayName: 'ana@example.com',
            } as never),
        ).toBe('ana-pop');
        expect(
            getArticleAuthorName(
                { userId: 'u1', username: 'ana@example.com', displayName: null } as never,
                'Contributor',
            ),
        ).toBe('Contributor');
    });

    it('never uses the email as a display name or in a profile URL', () => {
        expect(getUserDisplayName({ email: 'ana@example.com' })).toBe('User');
        expect(getUserDisplayName({ username: 'ana@example.com', email: 'ana@example.com' })).toBe(
            'User',
        );
        expect(
            getUserDisplayName({ firstName: 'Ana', lastName: 'Pop', email: 'ana@example.com' }),
        ).toBe('Ana Pop');
        expect(getProfileUrl('user-1', 'ana@example.com')).toBe('/profile/user-1');
        expect(getProfileUrl('user-1', 'ana-pop')).toBe('/profile/ana-pop');
    });

    it('does not suggest or accept an email as the public proposal author', () => {
        expect(splitDisplayName('ana@example.com')).toEqual(['', '']);
        expect(splitDisplayName('Ana Maria Pop')).toEqual(['Ana', 'Maria Pop']);

        const draft = {
            title: 'A good title',
            shortDescription: 'A short description long enough.',
            longDescription: 'x'.repeat(100),
            subtasks: [{ subtaskName: 'Overall', metricName: 'Score' }],
            authorFirstName: 'ana@example.com',
            authorLastName: 'Pop',
        };
        expect(buildProblemProposalReadiness(draft, [], null).idea).toBe(false);
        expect(
            buildProblemProposalReadiness({ ...draft, authorFirstName: 'Ana' }, [], null).idea,
        ).toBe(true);
    });
});
