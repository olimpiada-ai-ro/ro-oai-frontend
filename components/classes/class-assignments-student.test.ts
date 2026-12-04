import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn() }));
vi.mock('@/i18n/routing', () => ({ Link: () => null }));
vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

import { assignmentStatus } from '@/components/classes/class-assignments-student';
import type { ClassAssignment } from '@/lib/classes';

const now = Date.parse('2026-12-04T10:00:00Z');

function assignment(overrides: Partial<ClassAssignment>): ClassAssignment {
    return {
        id: 1,
        problemSetId: 3,
        slug: 'primele-probleme',
        title: 'Primele probleme',
        titleEn: null,
        dueAt: '2026-12-10T21:59:00Z',
        note: null,
        problemCount: 4,
        createdAt: '2026-12-01T08:00:00Z',
        solved: 0,
        solvedOnTime: 0,
        ...overrides,
    };
}

describe('a student’s place on an assignment (T-16)', () => {
    it('is not started, then in progress, while the due day is ahead', () => {
        expect(assignmentStatus(assignment({}), now)).toBe('NOT_STARTED');
        expect(assignmentStatus(assignment({ solved: 2, solvedOnTime: 2 }), now)).toBe(
            'IN_PROGRESS',
        );
    });

    it('is overdue once the due day has passed with problems left', () => {
        const late = assignment({ dueAt: '2026-12-01T21:59:00Z', solved: 3, solvedOnTime: 3 });
        expect(assignmentStatus(late, now)).toBe('OVERDUE');
    });

    it('is finished on time only when every problem was solved by the due day', () => {
        expect(assignmentStatus(assignment({ solved: 4, solvedOnTime: 4 }), now)).toBe(
            'DONE_ON_TIME',
        );
        const afterwards = assignment({
            dueAt: '2026-12-01T21:59:00Z',
            solved: 4,
            solvedOnTime: 3,
        });
        expect(assignmentStatus(afterwards, now)).toBe('DONE_LATE');
    });

    it('never calls an empty set finished', () => {
        expect(assignmentStatus(assignment({ problemCount: 0 }), now)).toBe('NOT_STARTED');
    });
});
