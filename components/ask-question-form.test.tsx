import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import roMessages from '@/locales/ro.json';

vi.mock('@/hooks/use-gtm-tracker', () => ({ useGTMTracker: () => ({ trackProblem: vi.fn() }) }));
vi.mock('@/components/ui/sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/api', () => ({ createQuestion: vi.fn() }));

import { AskQuestionForm } from '@/components/ask-question-form';

describe('how many characters a question has left', () => {
    it.each([
        ['ro', '5.000 / 5.000', '4.994 / 5.000'],
        ['en', '5,000 / 5,000', '4,994 / 5,000'],
        ['ka', '5000 / 5000', '4994 / 5000'],
    ])('is written in the language of the page, not of the browser: %s', (locale, empty, begun) => {
        render(
            <NextIntlClientProvider locale={locale} messages={roMessages}>
                <AskQuestionForm problemId={3} />
            </NextIntlClientProvider>,
        );
        expect(screen.getByText(empty)).toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'De ce?' } });
        expect(screen.getByText(begun)).toBeInTheDocument();
    });
});
