import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PracticePathChooser } from '@/components/onboarding/practice-path-chooser';
import { ACADEMY_PYTHON_URL, getPracticePaths } from '@/lib/practice-paths';

vi.mock('next-intl', () => ({
    useTranslations: () => (key: string) => key,
}));

describe('PracticePathChooser', () => {
    afterEach(() => {
        cleanup();
    });

    it('offers the three paths and reports the chosen one', async () => {
        const paths = getPracticePaths(371);
        const onChoose = vi.fn();
        const user = userEvent.setup();

        render(<PracticePathChooser paths={paths} busy={false} onChoose={onChoose} />);

        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByText('BEGINNER.title')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'links.oniaLocalSet' }));
        expect(onChoose).toHaveBeenCalledWith(paths[1]);

        const academy = screen.getByRole('link', { name: /links\.academyPython/ });
        expect(academy).toHaveAttribute('href', ACADEMY_PYTHON_URL);
        expect(academy).toHaveAttribute('target', '_blank');
        expect(academy).toHaveAttribute('rel', expect.stringContaining('noopener'));
    });

    it('disables the choices while onboarding closes', () => {
        render(<PracticePathChooser paths={getPracticePaths(null)} busy onChoose={vi.fn()} />);

        for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
        expect(screen.getByRole('button', { name: 'links.easyProblems' })).toBeInTheDocument();
    });
});
