import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type { ArticleSummary, OwnedArticle } from '@/lib/articles';

vi.mock(
    '@/i18n/routing',
    async () => (await import('@/components/__fixtures__/arabic-page')).plainRouting,
);
vi.mock(
    'next-intl/server',
    async () => (await import('@/components/__fixtures__/arabic-page')).arabicServer,
);
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'authenticated' }) }));
vi.mock('@/components/articles/article-rich-text-editor', () => ({
    ArticleRichTextEditor: () => null,
}));
vi.mock('@/lib/articles', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/articles')>()),
    searchArticleProblemOptions: async () => [
        { id: 4, title: 'Will it rain?', authors: [], isCurrentUserAuthor: false },
    ],
    getMyEditorialOpportunities: async () => ({
        totalProblems: 2,
        withoutPublishedEditorialCount: 1,
        withPublishedEditorialCount: 1,
        withoutPublishedEditorial: [
            { id: 4, title: 'Will it rain?', authors: [], publishedEditorials: [] },
        ],
        withPublishedEditorial: [
            {
                id: 3,
                title: 'Iris (easy)',
                authors: [],
                publishedEditorials: [
                    {
                        id: 7,
                        slug: 'iris',
                        language: 'ro',
                        title: 'Ce floare este?',
                        publishedAt: null,
                        updatedAt: '2026-12-15T10:00:00Z',
                    },
                ],
            },
        ],
    }),
}));

import { ArticleDetailView } from '@/components/articles/article-detail-view';
import { ArticleEditor } from '@/components/articles/article-editor';
import { ArticleInvitation } from '@/components/articles/article-invitation';
import { ArticleIndexView } from '@/components/articles/article-index-view';
import { EditorialOpportunities } from '@/components/articles/editorial-opportunities';
import { ProblemSearchCombobox } from '@/components/articles/problem-search-combobox';
import { WritingWorkspace } from '@/components/articles/writing-workspace';

const article = (over: Partial<ArticleSummary>): ArticleSummary => ({
    id: 1,
    slug: 'article',
    language: 'ro',
    title: 'Ce este o trăsătură?',
    excerpt: 'Începe de aici (chiar).',
    kind: 'PROBLEM_EDITORIAL',
    publicationStatus: 'PUBLISHED',
    publishedAt: null,
    updatedAt: '2026-12-15T10:00:00Z',
    authors: [],
    problem: { id: 3, title: 'Iris (easy)', authors: [] },
    ...over,
});

const ownArticle = (status: 'CHANGES_REQUESTED' | 'REJECTED'): OwnedArticle => ({
    ...article({ language: 'ro', kind: 'GENERAL', problem: null }),
    markdown: '# Text',
    images: [],
    sharedSubmission: null,
    sourceSharingConsent: false,
    version: 3,
    structureLocked: true,
    hasUnpublishedChanges: true,
    latestChangeRequest: {
        id: 9,
        version: 2,
        operation: 'UPDATE',
        status,
        submittedAt: '2026-12-12T08:00:00Z',
        reviewerMessage: 'De unde sunt datele?',
    },
    permissions: {
        canEdit: true,
        canSubmit: true,
        canRequestDelete: true,
        canCancelRequest: false,
        canResubmit: false,
    },
});

describe('articles in other languages on the Arabic site', () => {
    afterEach(cleanup);

    it('run from left to right in the list of articles', () => {
        renderOnArabicPage(
            <ArticleIndexView
                locale="ar"
                articles={{
                    content: [
                        article({}),
                        article({ id: 2, title: 'De ce arbori?', excerpt: 'Pentru că da!' }),
                    ],
                    page: { number: 0, size: 12, totalElements: 2, totalPages: 1 },
                }}
                labels={
                    new Proxy({}, { get: () => 'نص' }) as Parameters<
                        typeof ArticleIndexView
                    >[0]['labels']
                }
            />,
        );
        for (const text of [
            'Ce este o trăsătură?',
            'Începe de aici (chiar).',
            // After the Arabic words for "about problem" and its number.
            'Iris (easy)',
            'De ce arbori?',
            'Pentru că da!',
        ]) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right on their own page, and the name of their problem too', async () => {
        renderOnArabicPage(
            await ArticleDetailView({
                locale: 'ar',
                article: { ...article({}), sanitizedHtml: '<p>Text.</p>', sharedSubmission: null },
            }),
        );
        for (const text of ['Ce este o trăsătură?', 'Începe de aici (chiar).', 'Iris (easy)']) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right in the list of one’s own problems', async () => {
        renderOnArabicPage(<EditorialOpportunities />);
        await screen.findByText('Ce floare este?');
        for (const text of ['Ce floare este?', 'Iris (easy)', 'Will it rain?']) {
            expect(directionOf(text), text).toBe('ltr');
        }
    });

    it('run from left to right in the list of one’s own articles', () => {
        renderOnArabicPage(
            <WritingWorkspace
                locale="ar"
                articlePage={{
                    content: [ownArticle('REJECTED')],
                    page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
                }}
            />,
        );
        expect(directionOf('Ce este o trăsătură?')).toBe('ltr');
        expect(directionOf('Începe de aici (chiar).')).toBe('ltr');
    });

    it.each(['CHANGES_REQUESTED', 'REJECTED'] as const)(
        'are answered by a reviewer in the direction of the answer (%s)',
        (status) => {
            renderOnArabicPage(<ArticleEditor initialArticle={ownArticle(status)} />);
            expect(directionOf('De unde sunt datele?')).toBe('ltr');
            // The title being written, at the top.
            expect(directionOf('Ce este o trăsătură?')).toBe('ltr');
        },
    );

    it('have the name of their problem from left to right where it is chosen', async () => {
        const user = userEvent.setup();
        renderOnArabicPage(
            <ProblemSearchCombobox
                selected={{ id: 3, title: 'Iris (easy)', authors: [] }}
                onSelect={() => {}}
            />,
        );
        expect(directionOf('#3 · Iris (easy)')).toBe('ltr');

        await user.click(screen.getByRole('combobox'));
        await screen.findByText('Will it rain?');
        expect(directionOf('Will it rain?')).toBe('ltr');
    });

    it('run from left to right in an invitation to write one', () => {
        renderOnArabicPage(
            <ArticleInvitation
                invitationHandle="handle"
                locale="ar"
                authenticated={false}
                invitation={{
                    valid: true,
                    status: 'ACTIVE',
                    maskedEmail: 'a***_@example.test',
                    problem: { id: 3, title: 'Iris (easy)', authors: [] },
                    article: { id: 7, title: 'Ce floare este?' },
                    expiresAt: null,
                    message: 'Will you write it?',
                }}
            />,
        );
        for (const text of ['Ce floare este?', 'Iris (easy)', 'Will you write it?'])
            expect(directionOf(text), text).toBe('ltr');
        expect(directionOf('a***_@example.test')).toBe('auto');
    });
});
