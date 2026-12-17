import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { ClassJoinPreview } from '@/lib/classes';

const mocks = vi.hoisted(() => ({
    status: 'authenticated' as 'authenticated' | 'unauthenticated' | 'loading',
    replace: vi.fn(),
    previewJoin: vi.fn(),
    joinClass: vi.fn(),
}));

vi.mock('next-auth/react', () => ({ useSession: () => ({ status: mocks.status }) }));
vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/classes', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/classes')>()),
    previewJoin: mocks.previewJoin,
    joinClass: mocks.joinClass,
}));

import { ClassJoin } from '@/components/classes/class-join';

const preview: ClassJoinPreview = {
    classId: 12,
    name: 'Clasa a X-a B',
    description: 'Cercul de inteligență artificială',
    teacherName: 'Maria Popescu',
    memberCount: 24,
    alreadyMember: false,
    ownClass: false,
    full: false,
};

function renderJoin() {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ClassJoin />
        </NextIntlClientProvider>,
    );
}

describe('joining a class through its link (T-16)', () => {
    beforeEach(() => {
        mocks.status = 'authenticated';
        mocks.replace.mockReset();
        mocks.previewJoin.mockReset();
        mocks.joinClass.mockReset();
        window.sessionStorage.clear();
        window.history.replaceState(null, '', '/ro/classes/join#token=class_secret');
    });

    it('shows the class and what the teacher will see, then joins', async () => {
        mocks.previewJoin.mockResolvedValue(preview);
        mocks.joinClass.mockResolvedValue({ id: 12 });
        renderJoin();

        expect(await screen.findByRole('heading', { name: 'Clasa a X-a B' })).toBeInTheDocument();
        expect(mocks.previewJoin).toHaveBeenCalledWith('class_secret');
        expect(screen.getByText('Profesor: Maria Popescu')).toBeInTheDocument();
        expect(screen.getByText('24 de elevi')).toBeInTheDocument();
        expect(screen.getByText('Profesorul va vedea')).toBeInTheDocument();
        expect(screen.getByText('adresa ta de e-mail')).toBeInTheDocument();
        // The token leaves the address bar as soon as it is read.
        expect(window.location.hash).toBe('');

        await userEvent.click(screen.getByRole('button', { name: 'Intră în clasă' }));

        expect(mocks.joinClass).toHaveBeenCalledWith('class_secret');
        await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/classes/12'));
        expect(window.sessionStorage.getItem('class-join-token')).toBeNull();
    });

    it('shows the teacher title inside the localized preview', async () => {
        mocks.previewJoin.mockResolvedValue({
            ...preview,
            teacherIdentityPresentation: {
                title: { name: 'Platform staff' },
                usernameStyle: { color: 'CYAN' },
            },
        });
        renderJoin();
        expect(await screen.findByText('Maria Popescu')).toHaveClass('user-identity-color--cyan');
        expect(screen.getByTestId('user-identity-title')).toHaveTextContent('Platform staff');
    });

    it('asks a visitor to sign in and keeps the link for this tab', async () => {
        mocks.status = 'unauthenticated';
        mocks.previewJoin.mockResolvedValue(preview);
        renderJoin();

        const signIn = await screen.findByRole('link', { name: 'Autentifică-te' });
        expect(signIn).toHaveAttribute(
            'href',
            `/login?callbackUrl=${encodeURIComponent('/ro/classes/join')}`,
        );
        expect(screen.queryByRole('button', { name: 'Intră în clasă' })).not.toBeInTheDocument();
        expect(window.sessionStorage.getItem('class-join-token')).toBe('class_secret');
    });

    it('picks the link up again after the sign-in, when the fragment is gone', async () => {
        window.history.replaceState(null, '', '/ro/classes/join');
        window.sessionStorage.setItem('class-join-token', 'class_kept');
        mocks.previewJoin.mockResolvedValue(preview);
        renderJoin();

        await screen.findByRole('button', { name: 'Intră în clasă' });
        expect(mocks.previewJoin).toHaveBeenCalledWith('class_kept');
    });

    it('sends a student who already joined to the class', async () => {
        mocks.previewJoin.mockResolvedValue({ ...preview, alreadyMember: true });
        renderJoin();

        expect(await screen.findByText('Ești deja în această clasă.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Deschide clasa' })).toHaveAttribute(
            'href',
            '/classes/12',
        );
        expect(screen.queryByRole('button', { name: 'Intră în clasă' })).not.toBeInTheDocument();
    });

    it('explains a closed or replaced link and forgets it', async () => {
        const { ClassesError } = await import('@/lib/classes');
        mocks.previewJoin.mockRejectedValue(new ClassesError(404));
        renderJoin();

        expect(
            await screen.findByRole('heading', { name: 'Linkul nu mai este valabil' }),
        ).toBeInTheDocument();
        expect(window.sessionStorage.getItem('class-join-token')).toBeNull();
    });

    it('says when there is no link at all', async () => {
        window.history.replaceState(null, '', '/ro/classes/join');
        renderJoin();

        expect(
            await screen.findByRole('heading', { name: 'Lipsește linkul de înscriere' }),
        ).toBeInTheDocument();
        expect(mocks.previewJoin).not.toHaveBeenCalled();
    });

    it('tells a student without a platform profile what to do', async () => {
        const { ClassesError } = await import('@/lib/classes');
        mocks.previewJoin.mockResolvedValue(preview);
        mocks.joinClass.mockRejectedValue(new ClassesError(403));
        renderJoin();

        await userEvent.click(await screen.findByRole('button', { name: 'Intră în clasă' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Completează-ți întâi profilul de pe platformă',
        );
        expect(mocks.replace).not.toHaveBeenCalled();
    });
});
