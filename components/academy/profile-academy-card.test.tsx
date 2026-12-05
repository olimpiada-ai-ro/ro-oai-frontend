import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

import roMessages from '@/locales/ro.json';
import type { AcademyProgressView } from '@/lib/academy-progress';

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

import { ProfileAcademyCard } from '@/components/academy/profile-academy-card';

function renderCard(progress: AcademyProgressView) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            <ProfileAcademyCard progress={progress} />
        </NextIntlClientProvider>,
    );
}

const started: AcademyProgressView = {
    available: true,
    lessonsCompleted: 3,
    lastCompletedAt: '2026-12-01T10:00:00Z',
    coursesFinished: 1,
    courses: [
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
            url: 'https://ai-academia.ro/cursuri/date',
            done: 1,
            total: 3,
            finished: false,
            lastCompletedAt: '2026-12-01T10:00:00Z',
        },
    ],
};

describe('Academy progress on the student’s own profile (T-22)', () => {
    it('says it is private and apart from XP and rankings', () => {
        renderCard(started);
        const card = screen.getByRole('region', { name: 'Academia AI' });
        expect(
            within(card).getByText(/Le vezi doar tu\. Nu aduc XP și nu intră în clasamente\./),
        ).toBeInTheDocument();
    });

    it('lists each course with its lessons and links into the Academy', () => {
        renderCard(started);
        expect(screen.getByRole('link', { name: 'Primii pași în Python' })).toHaveAttribute(
            'href',
            'https://ai-academia.ro/cursuri/python-start',
        );
        expect(screen.getByText('2 lecții, curs terminat')).toBeInTheDocument();
        expect(screen.getByText('1 din 3 lecții')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Continuă la Academia AI' })).toHaveAttribute(
            'href',
            'https://ai-academia.ro/',
        );
    });

    it('keeps the totals when the course list cannot be read', () => {
        renderCard({ ...started, courses: null, coursesFinished: 0 });
        expect(screen.getByText('Lecții terminate')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
        expect(screen.queryByText('Cursuri terminate')).not.toBeInTheDocument();
        expect(screen.getByText(/Lista cursurilor nu poate fi citită acum/)).toBeInTheDocument();
    });

    it('invites a student who has not started yet', () => {
        renderCard({
            available: true,
            lessonsCompleted: 0,
            lastCompletedAt: null,
            coursesFinished: 0,
            courses: null,
        });
        expect(screen.getByText(/Nu ai terminat încă nicio lecție/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Începe la Academia AI' })).toBeInTheDocument();
    });

    it('says when the progress cannot be read at all', () => {
        renderCard({
            available: false,
            lessonsCompleted: 0,
            lastCompletedAt: null,
            coursesFinished: 0,
            courses: null,
        });
        expect(
            screen.getByText(/Progresul de la Academia AI nu poate fi citit acum/),
        ).toBeInTheDocument();
    });
});
