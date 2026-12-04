import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

import {
    combineAcademyProgress,
    type AcademyCatalogSummary,
    type AcademyProgress,
} from '@/lib/academy-progress';

const catalog: AcademyCatalogSummary = {
    courses: [
        {
            id: 'python-start',
            title: 'Primii pași în Python',
            level: 'Începător',
            url: 'https://ai-academia.ro/cursuri/python-start',
            lessons: [
                { id: 'salut', title: 'Primul tău program' },
                { id: 'medie', title: 'Calcule și valori returnate' },
            ],
        },
        {
            id: 'date',
            title: 'Date',
            url: 'https://example.com/elsewhere',
            lessons: [
                { id: 'salut', title: 'Tabele' },
                { id: 'curatare', title: 'Curățare' },
                { id: 'normalizare', title: 'Normalizare' },
            ],
        },
    ],
};

const progress: AcademyProgress = {
    available: true,
    lessonsCompleted: 5,
    lastCompletedAt: '2026-12-01T10:00:00Z',
    courses: [
        {
            courseId: 'python-start',
            lessonIds: ['salut', 'medie'],
            lastCompletedAt: '2026-11-20T10:00:00Z',
        },
        {
            courseId: 'date',
            lessonIds: ['salut', 'lectie-retrasa'],
            lastCompletedAt: '2026-12-01T10:00:00Z',
        },
        { courseId: 'curs-retras', lessonIds: ['x'], lastCompletedAt: '2026-10-01T10:00:00Z' },
    ],
};

describe('Academy progress on the profile (T-22)', () => {
    it('matches lessons by course and lesson id together', () => {
        const view = combineAcademyProgress(progress, catalog);
        expect(view.courses).toEqual([
            {
                id: 'python-start',
                title: 'Primii pași în Python',
                level: 'Începător',
                url: 'https://ai-academia.ro/cursuri/python-start',
                done: 2,
                total: 2,
                finished: true,
                lastCompletedAt: '2026-11-20T10:00:00Z',
            },
            {
                id: 'date',
                title: 'Date',
                level: null,
                // A link that does not lead into the Academy is replaced by its home page.
                url: 'https://ai-academia.ro/',
                done: 1,
                total: 3,
                finished: false,
                lastCompletedAt: '2026-12-01T10:00:00Z',
            },
        ]);
        expect(view.coursesFinished).toBe(1);
    });

    it('keeps the backend totals, which also count retired lessons', () => {
        const view = combineAcademyProgress(progress, catalog);
        expect(view.lessonsCompleted).toBe(5);
        expect(view.lastCompletedAt).toBe('2026-12-01T10:00:00Z');
    });

    it('shows only the totals when the catalog cannot be read', () => {
        const view = combineAcademyProgress(progress, null);
        expect(view.courses).toBeNull();
        expect(view.lessonsCompleted).toBe(5);
        expect(view.coursesFinished).toBe(0);
    });

    it('passes on that the Academy progress is unavailable', () => {
        const view = combineAcademyProgress(
            { available: false, lessonsCompleted: 0, lastCompletedAt: null, courses: [] },
            null,
        );
        expect(view.available).toBe(false);
    });
});
