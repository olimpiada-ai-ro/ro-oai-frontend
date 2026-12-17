import '@testing-library/jest-dom/vitest';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enMessages from '@/locales/en.json';

const mocks = vi.hoisted(() => ({
    session: { data: null as { id: string } | null },
    refresh: vi.fn(),
    toast: vi.fn(),
    trackProfile: vi.fn(),
    createMembershipRequest: vi.fn(),
    fetchApi: vi.fn(),
    getMyMembershipRequests: vi.fn(),
    leaveInstitution: vi.fn(),
}));

vi.mock('next-auth/react', () => ({ useSession: () => mocks.session }));
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/hooks/use-gtm-tracker', () => ({
    useGTMTracker: () => ({ trackProfile: mocks.trackProfile }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/api', () => ({
    createMembershipRequest: mocks.createMembershipRequest,
    fetchApi: mocks.fetchApi,
    getMyMembershipRequests: mocks.getMyMembershipRequests,
    leaveInstitution: mocks.leaveInstitution,
}));

import {
    InstitutionMemberBadge,
    InstitutionMembership,
    InstitutionMembershipControl,
} from '@/components/institution-membership';

const SCHOOL = 2053;

/** The visitor's own school, as their settings give it. */
function settingsWithSchool(id: number | null) {
    mocks.fetchApi.mockResolvedValue({
        ok: true,
        json: async () => ({ institution: id === null ? null : { id } }),
    });
}

function renderMembership() {
    render(
        <NextIntlClientProvider locale="en" messages={enMessages}>
            <InstitutionMembership institutionId={SCHOOL} institutionName="Tudor Vianu">
                <header data-testid="header">
                    <InstitutionMembershipControl />
                </header>
                <p>The school, rendered on the server</p>
                <div data-testid="badges">
                    <InstitutionMemberBadge />
                </div>
            </InstitutionMembership>
        </NextIntlClientProvider>,
    );
}

describe('joining and leaving a school from its server-rendered page', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.session = { data: { id: 'user-1' } };
        mocks.getMyMembershipRequests.mockResolvedValue([]);
        settingsWithSchool(null);
    });
    afterEach(cleanup);

    it('shows the page it wraps, and nothing more to a visitor who is not signed in', async () => {
        mocks.session = { data: null };

        renderMembership();

        expect(screen.getByText('The school, rendered on the server')).toBeInTheDocument();
        expect(screen.getByTestId('header')).toBeEmptyDOMElement();
        expect(screen.getByTestId('badges')).toBeEmptyDOMElement();
        expect(mocks.getMyMembershipRequests).not.toHaveBeenCalled();
        expect(mocks.fetchApi).not.toHaveBeenCalled();
    });

    it("reads the visitor's requests and school before offering to join", async () => {
        renderMembership();

        expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
        expect(await screen.findByRole('button', { name: 'Request to Join' })).toBeEnabled();
        expect(mocks.fetchApi).toHaveBeenCalledWith(expect.stringMatching(/\/profile\/settings$/));
    });

    it('shows a request that waits for a moderator', async () => {
        mocks.getMyMembershipRequests.mockResolvedValue([
            { id: 1, institution: { id: SCHOOL }, status: 'PENDING' },
        ]);

        renderMembership();

        expect(await screen.findByRole('button', { name: 'Request Pending' })).toBeDisabled();
    });

    it('joins a school that approves at once, then reads the page again for its members', async () => {
        mocks.createMembershipRequest.mockImplementation(async () => {
            settingsWithSchool(SCHOOL);
            return { status: 'APPROVED' };
        });
        renderMembership();

        fireEvent.click(await screen.findByRole('button', { name: 'Request to Join' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Send Request' }));

        await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
        expect(mocks.createMembershipRequest).toHaveBeenCalledWith(SCHOOL);
        expect(await screen.findByText('Already a Member')).toBeInTheDocument();
        // Out of reach until the dialog has closed, too.
        expect(
            await screen.findByRole('button', { name: 'Leave Institution' }),
        ).toBeInTheDocument();
        expect(mocks.trackProfile).toHaveBeenCalledWith('institution_membership', {
            actionType: 'join',
            institutionId: SCHOOL,
            institutionName: 'Tudor Vianu',
            autoApproved: true,
        });
    });

    it('sends a request to a school whose moderators approve, without refreshing', async () => {
        mocks.createMembershipRequest.mockResolvedValue({ status: 'PENDING' });
        renderMembership();

        fireEvent.click(await screen.findByRole('button', { name: 'Request to Join' }));
        mocks.getMyMembershipRequests.mockResolvedValue([
            { id: 2, institution: { id: SCHOOL }, status: 'PENDING' },
        ]);
        fireEvent.click(await screen.findByRole('button', { name: 'Send Request' }));

        expect(await screen.findByRole('button', { name: 'Request Pending' })).toBeDisabled();
        expect(mocks.refresh).not.toHaveBeenCalled();
    });

    it('leaves the school, then reads the page again for its members', async () => {
        settingsWithSchool(SCHOOL);
        mocks.leaveInstitution.mockImplementation(async () => settingsWithSchool(null));
        renderMembership();

        expect(await screen.findByText('Already a Member')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Leave Institution' }));
        const dialog = await screen.findByRole('alertdialog');
        fireEvent.click(
            Array.from(dialog.querySelectorAll('button')).find(
                (button) => button.textContent === 'Leave Institution',
            )!,
        );

        await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
        expect(mocks.leaveInstitution).toHaveBeenCalledTimes(1);
        expect(await screen.findByRole('button', { name: 'Request to Join' })).toBeInTheDocument();
        expect(screen.queryByText('Already a Member')).not.toBeInTheDocument();
    });
});
