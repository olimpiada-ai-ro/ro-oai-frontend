import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { ProblemStatsLine, ProblemStatsPanel, ProblemStatusBadge } from './problem-stats';
import roMessages from '@/locales/ro.json';

function inRomanian(children: ReactNode) {
    return render(
        <NextIntlClientProvider locale="ro" messages={roMessages}>
            {children}
        </NextIntlClientProvider>,
    );
}

describe('solve statistics (task T-09)', () => {
    it('shows attempts, solves and the typical time on a catalog entry', () => {
        inRomanian(
            <ProblemStatsLine
                stats={{ attemptedCount: 312, solvedCount: 1, typicalSolveMinutes: 131 }}
            />,
        );

        expect(screen.getByText('312 au încercat')).toBeInTheDocument();
        expect(screen.getByText('1 a rezolvat')).toBeInTheDocument();
        expect(screen.getByText('~2 h 10 min')).toBeInTheDocument();
        expect(
            screen.getByLabelText(
                '312 au încercat, 1 a rezolvat, Timp tipic până la 100 de puncte: 2 h 10 min',
            ),
        ).toBeInTheDocument();
    });

    it('says when nobody has tried a problem', () => {
        inRomanian(
            <ProblemStatsLine
                stats={{ attemptedCount: 0, solvedCount: 0, typicalSolveMinutes: null }}
            />,
        );
        expect(screen.getByText('Nimeni nu a încercat-o încă')).toBeInTheDocument();
    });

    it('explains a missing typical time on the problem page', () => {
        inRomanian(
            <ProblemStatsPanel
                stats={{ attemptedCount: 20, solvedCount: 4, typicalSolveMinutes: null }}
            />,
        );
        expect(screen.getByText('Au rezolvat (100 de puncte)')).toBeInTheDocument();
        expect(screen.getByText('Încă prea puține rezolvări cronometrate')).toBeInTheDocument();
    });

    it('shows the student status only once they submitted', () => {
        const { container } = inRomanian(<ProblemStatusBadge status="UNATTEMPTED" />);
        expect(container).toBeEmptyDOMElement();
        inRomanian(<ProblemStatusBadge status="IMPROVABLE" />);
        expect(screen.getByText('De îmbunătățit')).toBeInTheDocument();
    });
});
