import '@testing-library/jest-dom/vitest';

import { DirectionProvider } from '@radix-ui/react-direction';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { ProblemList } from '@/components/problem-list';
import type { Problem } from '@/lib/types';
import messages from '@/locales/he.json';

vi.mock('@/i18n/routing', () => ({
    Link: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
        <a href={String(href)} {...props}>
            {children}
        </a>
    ),
}));

function problem(id: number, translations: Partial<Problem>): Problem {
    return {
        id,
        title: 'Dialectele limbii române',
        shortDescription: 'Clasificați propozițiile după dialect.',
        difficulty: 'Easy',
        author: 'Autor',
        lastAttemptedScore: null,
        partialTopScore: 0,
        isInOngoingCompetition: false,
        selectedSubmissionIds: [],
        subtasks: null,
        ...translations,
    };
}

// A Hebrew title or description often begins with a name in Latin letters.
const problems = [
    problem(1, {
        titleHe: 'DialectRO: סיווג ניבים של השפה הרומנית',
        shortDescriptionHe: 'DialectRO הוא אוסף משפטים; סווגו כל משפט לפי הניב שלו.',
    }),
    problem(2, {
        titleEn: 'Bank Marketing',
        shortDescriptionEn: 'Predict whether a client subscribes.',
    }),
];

describe.each(['cards', 'ledger'] as const)('the problem list as %s', (variant) => {
    it('runs each title and description in the direction of its own language', () => {
        render(
            <NextIntlClientProvider locale="he" messages={messages} timeZone="UTC">
                <DirectionProvider dir="rtl">
                    <ProblemList problems={problems} variant={variant} hideProgress />
                </DirectionProvider>
            </NextIntlClientProvider>,
        );

        expect(screen.getByText('DialectRO: סיווג ניבים של השפה הרומנית')).toHaveAttribute(
            'dir',
            'rtl',
        );
        expect(screen.getByText(/^DialectRO הוא אוסף משפטים/)).toHaveAttribute('dir', 'rtl');
        // No Hebrew translation: shown in English, from left to right.
        expect(screen.getByText('Bank Marketing')).toHaveAttribute('dir', 'ltr');
        expect(screen.getByText('Predict whether a client subscribes.')).toHaveAttribute(
            'dir',
            'ltr',
        );
    });
});
