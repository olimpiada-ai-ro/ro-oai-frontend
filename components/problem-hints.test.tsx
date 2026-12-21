import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { ProblemHints } from '@/lib/problem-guidance';

vi.mock('next/navigation', () => ({
    usePathname: () => '/ro/problems/42',
}));

vi.mock('@/i18n/routing', async () => {
    const ReactModule = await import('react');
    return {
        Link: ReactModule.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

const api = vi.hoisted(() => ({ revealHints: vi.fn() }));
vi.mock('@/lib/problem-guidance', () => ({
    revealHints: api.revealHints,
    hintHtml: (hint: { html: string }) => hint.html,
}));

import { ProblemHintsSection } from './problem-hints';

function renderHints(initial: ProblemHints | null) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ProblemHintsSection problemId={42} initial={initial} />
        </NextIntlClientProvider>,
    );
}

const closed: ProblemHints = { total: 2, revealed: 0, lock: null, hints: [] };

describe('ProblemHintsSection (T-18)', () => {
    // A block body: a function returned from beforeEach would run as a cleanup hook.
    beforeEach(() => {
        api.revealHints.mockReset();
    });

    it('renders nothing without hints', () => {
        const { container } = renderHints({ total: 0, revealed: 0, lock: null, hints: [] });
        expect(container).toBeEmptyDOMElement();
    });

    it('opens the next hint, one at a time', async () => {
        api.revealHints.mockResolvedValue({
            total: 2,
            revealed: 1,
            lock: null,
            hints: [{ position: 1, html: '<p>Citește datele.</p>', htmlEn: null }],
        });
        renderHints(closed);
        expect(screen.getByText('0 din 2 deschise')).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Deschide indiciul 1' }));

        expect(api.revealHints).toHaveBeenCalledWith(42, 1);
        expect(await screen.findByText('Citește datele.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Deschide indiciul 2' })).toBeInTheDocument();
    });

    it('asks visitors to sign in and keeps the hints closed during a simulation', () => {
        const { unmount } = renderHints({ ...closed, lock: 'SIGN_IN' });
        const login = screen.getByRole('link', { name: 'Autentifică-te ca să le deschizi' });
        expect(login).toHaveAttribute('href', '/login?callbackUrl=%2Fro%2Fproblems%2F42');
        expect(login).toHaveAttribute('rel', 'nofollow');
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        unmount();

        renderHints({ ...closed, lock: 'SIMULATION_RUNNING' });
        expect(
            screen.getByText('Indiciile sunt ascunse cât timp simulezi această rundă.'),
        ).toBeInTheDocument();
    });

    it('says so when opening fails', async () => {
        api.revealHints.mockRejectedValue(new Error('409'));
        renderHints(closed);
        fireEvent.click(screen.getByRole('button', { name: 'Deschide indiciul 1' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Nu am putut deschide indiciul.',
        );
    });
});
