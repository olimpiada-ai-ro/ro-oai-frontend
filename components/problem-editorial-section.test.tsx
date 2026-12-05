import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { ArticleSummary } from '@/lib/articles';

vi.mock('next/navigation', () => ({
    usePathname: () => '/ro/problems/79',
}));

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'unauthenticated' }) }));

vi.mock('@/i18n/routing', async () => {
    const ReactModule = await import('react');
    return {
        Link: ReactModule.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; locale?: string }
        >(({ href, locale: _locale, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

vi.mock('@/components/editorial', () => ({
    EditorialTab: ({ editorial }: { editorial: { content: string } }) => (
        <div data-testid="official-editorial">{editorial.content}</div>
    ),
}));

import { ProblemEditorialSection } from './problem-editorial-section';

const article = {
    id: 2,
    slug: 'parkinson',
    kind: 'PROBLEM_EDITORIAL',
    language: 'ro',
    title: 'Analiza riscurilor Parkinson',
    excerpt: 'Cum am abordat problema.',
    authors: [],
} as unknown as ArticleSummary;

function renderSection(state: React.ComponentProps<typeof ProblemEditorialSection>['state']) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ProblemEditorialSection
                problemId={79}
                state={state}
                articles={[article]}
                articleCount={1}
            />
        </NextIntlClientProvider>,
    );
}

describe('ProblemEditorialSection (T-18)', () => {
    it('keeps the editorial closed until the first submission, saying what waits', () => {
        renderSection({
            hasOfficial: true,
            communityCount: 1,
            lock: 'ATTEMPT_FIRST',
            official: null,
        });
        expect(
            screen.getByText(/Editorialul se deschide după prima ta trimitere/),
        ).toBeInTheDocument();
        expect(screen.getByText(/editorialul oficial al rundei/)).toBeInTheDocument();
        expect(
            screen.getByText('Te așteaptă un editorial scris de comunitate.'),
        ).toBeInTheDocument();
        expect(screen.queryByText('Analiza riscurilor Parkinson')).not.toBeInTheDocument();
    });

    it('shows the official and community editorials once open', () => {
        renderSection({
            hasOfficial: true,
            communityCount: 1,
            lock: null,
            official: {
                competitionId: 7,
                competitionName: 'Simulare Etapa Locală',
                content: '## Soluția',
                authors: [],
                featuredSolutions: [],
                updatedAt: '2026-12-03T10:00:00Z',
            },
        });
        expect(screen.getByTestId('official-editorial')).toHaveTextContent('## Soluția');
        expect(screen.getByText('Analiza riscurilor Parkinson')).toBeInTheDocument();
    });

    it('falls back to the articles when the state is unknown, and hides an empty block', () => {
        const { unmount } = renderSection(null);
        expect(screen.getByText('Analiza riscurilor Parkinson')).toBeInTheDocument();
        unmount();
        const { container } = renderSection({
            hasOfficial: false,
            communityCount: 0,
            lock: null,
            official: null,
        });
        expect(container).toBeEmptyDOMElement();
    });
});
