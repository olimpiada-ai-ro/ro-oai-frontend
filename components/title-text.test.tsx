import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));

import { PlatformPageHeader, PlatformPageTitle } from '@/components/platform-page-shell';
import { TitleText } from '@/components/title-text';

describe('TitleText', () => {
    afterEach(cleanup);

    it('adds no element to a title without a hyphen or a number', () => {
        const { container } = render(
            <h1>
                <TitleText text="Clasificarea stărilor echipamentelor" />
            </h1>,
        );

        expect(container.querySelector('span')).toBeNull();
        expect(container.querySelector('h1')).toHaveTextContent(
            'Clasificarea stărilor echipamentelor',
        );
    });

    it('keeps a word with a hyphen, and a number with its word, on one line', () => {
        const { container } = render(
            <h1>
                <TitleText text="Pregătește-te pentru ONIA 2027" />
            </h1>,
        );

        const whole = [...container.querySelectorAll('.whitespace-nowrap')].map(
            (piece) => piece.textContent,
        );
        expect(whole).toEqual(['Pregătește-te', 'ONIA 2027']);
    });

    it('leaves the title’s text exactly as it was written', () => {
        const title = 'IOAI 2026 — Individual Contest — Ziua 1 · Antrenament';
        render(
            <h1>
                <TitleText text={title} />
            </h1>,
        );

        expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
        expect(screen.getByRole('heading').textContent).toBe(title);
    });
});

describe('PlatformPageTitle', () => {
    afterEach(cleanup);

    it('sizes a text title by its widest piece that must stay whole', () => {
        render(<PlatformPageTitle>ONIA Winter-Warmup #1</PlatformPageTitle>);

        const heading = screen.getByRole('heading', { level: 1, name: 'ONIA Winter-Warmup #1' });
        expect(heading).toHaveClass('platform-page-title');
        expect(heading).toHaveAttribute('data-fit', 'words');
        // The size is measured against the title's own box.
        expect(heading.parentElement).toHaveClass('platform-title-box');

        const unit = Number(heading.style.getPropertyValue('--title-unit-em'));
        const line = Number(heading.style.getPropertyValue('--title-line-em'));
        expect(unit).toBeGreaterThan(10);
        expect(line).toBeGreaterThan(unit);
        expect(heading.querySelector('.whitespace-nowrap')).toHaveTextContent('Winter-Warmup #1');
    });

    it('can ask for the whole title on one line', () => {
        render(<PlatformPageTitle fit="line">ONIA Winter-Warmup #1</PlatformPageTitle>);

        expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('data-fit', 'line');
    });

    it('leaves a title that is not plain text as it is', () => {
        render(
            <PlatformPageTitle>
                <span data-testid="custom">Profil</span>
            </PlatformPageTitle>,
        );

        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading).not.toHaveAttribute('data-fit');
        expect(heading.parentElement).not.toHaveClass('platform-title-box');
        expect(screen.getByTestId('custom')).toBeInTheDocument();
    });

    it('runs a title somebody wrote in its own direction', () => {
        const { rerender } = render(<PlatformPageTitle dir="ltr">Iris (easy)</PlatformPageTitle>);
        expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('dir', 'ltr');

        rerender(
            <PlatformPageTitle dir="ltr">
                <em>Iris</em> (easy)
            </PlatformPageTitle>,
        );
        expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('dir', 'ltr');

        rerender(<PlatformPageHeader title="Iris (easy)" titleDir="ltr" />);
        expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('dir', 'ltr');

        // One of the site's own runs as the page does.
        rerender(<PlatformPageHeader title="Competiții" />);
        expect(screen.getByRole('heading', { level: 1 })).not.toHaveAttribute('dir');
    });

    it('is what a page header renders its title with', () => {
        render(<PlatformPageHeader title="K-Means pe date reale" titleFit="line" />);

        const heading = screen.getByRole('heading', { level: 1, name: 'K-Means pe date reale' });
        expect(heading).toHaveAttribute('data-fit', 'line');
        expect(heading.querySelector('.whitespace-nowrap')).toHaveTextContent('K-Means');
    });

    it('keeps a short title in one text node, as before', () => {
        render(<PlatformPageHeader title="Competiții" />);

        const heading = screen.getByRole('heading', { level: 1, name: 'Competiții' });
        expect(heading.childNodes).toHaveLength(1);
        expect(heading.querySelector('span')).toBeNull();
    });
});
