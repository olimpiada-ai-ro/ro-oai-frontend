import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const apiMocks = vi.hoisted(() => ({
    fetchApi: vi.fn(),
    getCounties: vi.fn(),
    getCountries: vi.fn(),
    getInstitutions: vi.fn(),
    getMyMembershipRequests: vi.fn(),
}));
const routerReplaceMock = vi.hoisted(() => vi.fn());
let currentSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
    unstable_rethrow: vi.fn(),
    usePathname: () => '/en/institutions',
    useRouter: () => ({ replace: routerReplaceMock }),
    useSearchParams: () => currentSearchParams,
}));

vi.mock('next-intl/server', () => ({
    getTranslations: async () => (key: string) => key,
    setRequestLocale: vi.fn(),
}));
vi.mock('@/lib/page-messages', () => ({ withMessages: (_: string[], Page: unknown) => Page }));
vi.mock('@/lib/i18n-server', () => ({ getServerLocale: async () => 'en' }));
vi.mock('@/lib/seo/page-metadata', () => ({ generateInstitutionsMetadata: vi.fn() }));

vi.mock('next-auth/react', () => ({
    useSession: () => ({ data: null }),
}));

vi.mock('next/font/google', () => ({
    Onest: () => ({ className: 'platform-sans', variable: '--font-platform-sans' }),
    Unbounded: () => ({ className: 'platform-display', variable: '--font-platform-display' }),
}));

vi.mock('next-intl', () => {
    const translate = (key: string, values?: { count?: number }) =>
        key === 'institutions.resultsCount' ? `${values?.count ?? 0} institutions` : key;
    return { useLocale: () => 'en', useTranslations: () => translate };
});

vi.mock('@/hooks/use-toast', () => {
    const toast = vi.fn();
    return { useToast: () => ({ toast }) };
});

vi.mock('@/lib/api', () => ({
    createMembershipRequest: vi.fn(),
    ...apiMocks,
}));

vi.mock('@/components/country-selector', () => ({
    CountrySelector: ({ value }: { value?: string | null }) => (
        <div data-testid="country-selector">{value ?? 'ALL'}</div>
    ),
}));

vi.mock('@/components/membership-request-dialog', () => ({
    MembershipRequestDialog: () => null,
}));

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');
    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

import { InstitutionListView } from '@/components/institution-list-view';

import InstitutionsPage from '@/app/[locale]/institutions/page';

const school = {
    id: 8,
    name: 'Example School',
    type: 'LICEU',
    memberCount: 6,
    country: { code: 'RO', name: 'Romania' },
    county: { id: 7, name: 'Cluj', code: 'CJ' },
    moderators: [{ email: 'private@example.test' }],
};

function directory() {
    return InstitutionsPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve(Object.fromEntries(currentSearchParams)),
    });
}

describe('the institution directory', () => {
    beforeEach(() => {
        currentSearchParams = new URLSearchParams();
        routerReplaceMock.mockReset();
        Object.values(apiMocks).forEach((mock) => mock.mockReset());
        apiMocks.getCountries.mockResolvedValue([]);
        apiMocks.getCounties.mockResolvedValue([
            { id: 7, name: 'Cluj', code: 'CJ' },
            { id: 999, name: 'International', code: 'XX' },
        ]);
        apiMocks.getInstitutions.mockResolvedValue({
            content: [],
            totalElements: 0,
            totalPages: 0,
            size: 12,
            number: 0,
        });
        apiMocks.getMyMembershipRequests.mockResolvedValue([]);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('serves active schools and pagination without a second request on mount', async () => {
        const content = Array.from({ length: 12 }, (_, id) => ({ ...school, id: id + 1 }));
        apiMocks.getInstitutions.mockResolvedValueOnce({
            content,
            totalElements: 15,
            totalPages: 2,
            number: 0,
            size: 12,
        });
        currentSearchParams = new URLSearchParams('utm_source=community');
        const tree = await directory();
        const html = renderToStaticMarkup(tree);
        expect(html).toContain('href="/institutions/12"');
        expect(html).toContain('15 institutions');
        expect(JSON.stringify(tree)).not.toContain('private@example.test');
        expect(apiMocks.getInstitutions).toHaveBeenCalledWith(
            { sort: 'memberCount', direction: 'desc' },
            0,
            12,
        );
        render(tree);
        expect(apiMocks.getInstitutions).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', { name: 'common.next' }));
        expect(apiMocks.getInstitutions).toHaveBeenLastCalledWith(
            { sort: 'memberCount', direction: 'desc' },
            1,
            12,
        );
        expect(routerReplaceMock).toHaveBeenCalledWith(
            '/en/institutions?utm_source=community&page=2',
            { scroll: false },
        );
    });

    it('omits empty schools from the server payload without hiding joinable schools from the directory', async () => {
        apiMocks.getInstitutions.mockResolvedValue({
            content: [school, { ...school, id: 9, memberCount: 0, name: 'New School' }],
            totalElements: 2,
            totalPages: 1,
            number: 0,
            size: 12,
        });
        const tree = await directory();
        expect(renderToStaticMarkup(tree)).toContain('Example School');
        expect(JSON.stringify(tree)).not.toContain('New School');
        render(tree);
        await screen.findByText('New School');
    });

    it('falls back to the browser on a failed server request', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        apiMocks.getInstitutions.mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce({
            content: [school],
            totalElements: 1,
            totalPages: 1,
            number: 0,
            size: 12,
        });
        render(await directory());
        await screen.findByText('Example School');
        expect(apiMocks.getInstitutions).toHaveBeenCalledTimes(2);
    });

    it('filters a non-Romanian directory by country without exposing counties', async () => {
        currentSearchParams = new URLSearchParams('countryCode=DZ&sort=country');
        const tree = await directory();
        expect(apiMocks.getInstitutions).not.toHaveBeenCalled();
        render(tree);

        await waitFor(() => expect(apiMocks.getInstitutions).toHaveBeenCalled());

        expect(screen.getByTestId('country-selector').textContent).toBe('DZ');
        expect(screen.queryByText('institutions.filterByCounty')).toBeNull();
        expect(apiMocks.getCounties).not.toHaveBeenCalled();
        expect(apiMocks.getInstitutions).toHaveBeenCalledWith(
            expect.objectContaining({
                countryCode: 'DZ',
                sort: 'country',
                direction: 'asc',
            }),
            0,
            12,
        );
    });

    it('treats legacy countyId-only links as Romania and excludes International', async () => {
        currentSearchParams = new URLSearchParams('countyId=7');
        render(<InstitutionListView />);

        await waitFor(() => expect(apiMocks.getCounties).toHaveBeenCalled());
        await waitFor(() =>
            expect(apiMocks.getInstitutions).toHaveBeenCalledWith(
                expect.objectContaining({
                    countryCode: 'RO',
                    countyId: 7,
                }),
                0,
                12,
            ),
        );

        expect(screen.getByTestId('country-selector').textContent).toBe('RO');
        expect(screen.getByText('institutions.filterByCounty')).toBeTruthy();
        expect(screen.queryByText('International')).toBeNull();
    });
});
