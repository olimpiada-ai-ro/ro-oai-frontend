import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { ClassAssignment, ClassStudent } from '@/lib/classes';

const mocks = vi.hoisted(() => ({
    refresh: vi.fn(),
    removeClassMember: vi.fn(),
    downloadClassCsv: vi.fn(),
}));

vi.mock('@/i18n/routing', () => ({
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: 'font-sans', variable: '--font-platform-sans' },
    platformDisplay: { className: 'font-display', variable: '--font-platform-display' },
}));
vi.mock('@/lib/classes', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/classes')>()),
    removeClassMember: mocks.removeClassMember,
    downloadClassCsv: mocks.downloadClassCsv,
}));

import { ClassStudentsTable } from '@/components/classes/class-students-table';

const assignment: ClassAssignment = {
    id: 7,
    problemSetId: 3,
    slug: 'primele-probleme',
    title: 'Primele probleme',
    titleEn: null,
    dueAt: '2026-12-11T21:59:00Z',
    note: null,
    problemCount: 3,
    createdAt: '2026-12-04T10:00:00Z',
    solved: null,
    solvedOnTime: null,
};

function student(overrides: Partial<ClassStudent> = {}): ClassStudent {
    return {
        userId: 'u-ana',
        username: 'ana-elev',
        firstName: 'Ana',
        lastName: 'Ionescu',
        joinedAt: '2026-12-04T10:01:00Z',
        lastActivityAt: '2026-12-04T09:42:00Z',
        submissionsLast7Days: 2,
        submissionsLast30Days: 5,
        problemsSolved: 1,
        problemsAttempted: 2,
        seasonScore: 160,
        path: {
            started: false,
            currentWeek: null,
            totalWeeks: 26,
            stepsDone: 4,
            stepsTotal: 55,
            currentModule: null,
            currentModuleEn: null,
        },
        assignments: [{ assignmentId: 7, solved: 3, solvedOnTime: 3, attempted: 3 }],
        ...overrides,
    };
}

function renderTable(students: ClassStudent[], assignments: ClassAssignment[] = [assignment]) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ClassStudentsTable classId={12} students={students} assignments={assignments} />
        </NextIntlClientProvider>,
    );
}

describe('the teacher’s students table (T-16)', () => {
    beforeEach(() => {
        mocks.refresh.mockReset();
        mocks.removeClassMember.mockReset();
        mocks.downloadClassCsv.mockReset();
    });

    it('shows one row per student with activity, problems, Path and assignments', () => {
        renderTable([
            student(),
            student({
                userId: 'u-dan',
                username: 'dan',
                firstName: null,
                lastName: null,
                lastActivityAt: null,
                path: {
                    started: true,
                    currentWeek: 3,
                    totalWeeks: 26,
                    stepsDone: 9,
                    stepsTotal: 55,
                    currentModule: 'Regresie',
                    currentModuleEn: null,
                },
                assignments: [],
            }),
        ]);

        const ana = screen.getByRole('row', { name: /Ionescu Ana/ });
        expect(within(ana).getByRole('link', { name: '@ana-elev' })).toHaveAttribute(
            'href',
            '/profile/ana-elev',
        );
        expect(within(ana).getByText('2 / 5')).toBeInTheDocument();
        expect(within(ana).getByText('1 / 2')).toBeInTheDocument();
        expect(within(ana).getByText('160')).toBeInTheDocument();
        // Steps count even before the student starts the Path.
        expect(within(ana).getByText('Neînceput · 4/55 pași')).toBeInTheDocument();
        expect(within(ana).getByText('1 din 1')).toBeInTheDocument();

        const dan = screen.getByRole('row', { name: /dan/ });
        expect(within(dan).getByText('Fără activitate')).toBeInTheDocument();
        expect(within(dan).getByText('Săptămâna 3 din 26 · 9/55 pași')).toBeInTheDocument();
        expect(within(dan).getByText('0 din 1')).toBeInTheDocument();
    });

    it('keeps a date on one line, also where it is longer than in Romanian', () => {
        renderTable([student()]);
        expect(screen.getByText('4 dec. 2026')).toHaveClass('whitespace-nowrap');
    });

    it('says what the numbers leave out', () => {
        renderTable([student()]);
        expect(
            screen.getByText(/Nu vezi adresele de e-mail ale elevilor și nici codul soluțiilor/),
        ).toBeInTheDocument();
    });

    it('removes a student only after a confirmation', async () => {
        mocks.removeClassMember.mockResolvedValue(undefined);
        renderTable([student()]);

        await userEvent.click(
            screen.getByRole('button', { name: 'Scoate din clasă: Ionescu Ana' }),
        );
        expect(mocks.removeClassMember).not.toHaveBeenCalled();

        const dialog = await screen.findByRole('alertdialog');
        expect(dialog).toHaveTextContent('Îl scoți pe Ionescu Ana din clasă?');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Scoate din clasă' }));

        expect(mocks.removeClassMember).toHaveBeenCalledWith(12, 'u-ana');
        await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    });

    it('downloads the CSV and says when that fails', async () => {
        mocks.downloadClassCsv.mockRejectedValue(new Error('offline'));
        renderTable([student()]);

        await userEvent.click(screen.getByRole('button', { name: 'Descarcă CSV' }));

        expect(mocks.downloadClassCsv).toHaveBeenCalledWith(12);
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Fișierul nu a putut fi descărcat.',
        );
    });

    it('invites the teacher to share the link while the class is empty', () => {
        renderTable([]);
        expect(screen.getByText(/Niciun elev încă/)).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});
