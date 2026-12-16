import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { directionOf, renderOnArabicPage } from '@/components/__fixtures__/arabic-page';
import type { ClassAssignment, ClassStudent, ClassSummary } from '@/lib/classes';

const texts = vi.hoisted(() => ({
    name: 'Clasa a X-a (B)',
    description: 'Ce facem marți?',
    assignment: 'The first 10 (easy)',
    note: 'Until Friday, please!',
}));

const summary: ClassSummary = {
    id: 12,
    name: texts.name,
    description: texts.description,
    role: 'STUDENT',
    teacherName: 'Maria',
    memberCount: 24,
    openAssignments: 1,
    createdAt: '2026-12-01T10:00:00Z',
};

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
vi.mock('@/lib/classes', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/classes')>()),
    previewJoin: async () => ({
        classId: 12,
        name: texts.name,
        description: texts.description,
        teacherName: 'Maria',
        memberCount: 24,
        alreadyMember: false,
        ownClass: false,
        full: false,
    }),
}));

import { ClassAssignmentsStudent } from '@/components/classes/class-assignments-student';
import { ClassAssignmentsTeacher } from '@/components/classes/class-assignments-teacher';
import { ClassCard } from '@/components/classes/class-card';
import { ClassJoin } from '@/components/classes/class-join';
import { ClassLeaderboard } from '@/components/classes/class-leaderboard';
import { ClassStudentsTable } from '@/components/classes/class-students-table';

const assignment: ClassAssignment = {
    id: 1,
    problemSetId: 1,
    slug: 'first-ten',
    title: texts.assignment,
    titleEn: null,
    dueAt: '2099-12-18T21:59:59Z',
    note: texts.note,
    problemCount: 10,
    createdAt: '2026-12-01T10:00:00Z',
    solved: 2,
    solvedOnTime: 2,
};

const expectLeftToRight = (...all: string[]) => {
    for (const text of all) expect(directionOf(text), text).toBe('ltr');
};

describe('what a teacher wrote in another language, on the Arabic site', () => {
    afterEach(cleanup);

    it('runs from left to right on the card of a class', async () => {
        renderOnArabicPage(await ClassCard({ summary, locale: 'ar' }));
        expectLeftToRight(texts.name, texts.description);
    });

    it('runs from left to right in an invitation', async () => {
        window.history.replaceState(null, '', '/ar/classes/join#token=class_secret');
        renderOnArabicPage(<ClassJoin />);
        await screen.findByText(texts.description);
        expectLeftToRight(texts.name, texts.description);
    });

    it('runs from left to right in the homework, for the student and the teacher', async () => {
        const { unmount } = renderOnArabicPage(
            await ClassAssignmentsStudent({ assignments: [assignment], locale: 'ar' }),
        );
        expectLeftToRight(texts.assignment, texts.note);
        unmount();

        renderOnArabicPage(
            <ClassAssignmentsTeacher
                classId={12}
                assignments={[assignment]}
                students={[]}
                sets={[]}
            />,
        );
        expectLeftToRight(texts.assignment, texts.note);
    });

    it('sets the names of the students apart from the Arabic words around them', async () => {
        // A username may end in a mark that would stand at its other end: "_ana".
        const student: ClassStudent = {
            userId: 'user-1',
            username: 'ana_',
            firstName: 'Ana',
            lastName: 'Pop-Ionescu',
            joinedAt: '2026-12-01T10:00:00Z',
            lastActivityAt: null,
            submissionsLast7Days: 0,
            submissionsLast30Days: 0,
            problemsSolved: 0,
            problemsAttempted: 0,
            seasonScore: 0,
            path: {
                started: false,
                currentWeek: null,
                totalWeeks: 4,
                stepsDone: 0,
                stepsTotal: 4,
                currentModule: null,
                currentModuleEn: null,
            },
            assignments: [],
        };
        const { unmount } = renderOnArabicPage(
            <ClassStudentsTable classId={12} students={[student]} assignments={[]} />,
        );
        expect(directionOf('Pop-Ionescu Ana')).toBe('auto');
        expect(directionOf('@ana_')).toBe('auto');
        unmount();

        const board = renderOnArabicPage(
            await ClassLeaderboard({
                rows: [
                    {
                        rank: 1,
                        userId: 'user-1',
                        username: 'ana_',
                        score: 10,
                        solved: 1,
                        you: false,
                    },
                ],
                season: '2026-2027',
                locale: 'ar',
            }),
        );
        expect(directionOf('ana_')).toBe('auto');
        board.unmount();

        renderOnArabicPage(
            <ClassAssignmentsTeacher
                classId={12}
                assignments={[assignment]}
                students={[student]}
                sets={[]}
            />,
        );
        expect(directionOf('Pop-Ionescu Ana')).toBe('auto');
    });
});
