import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

vi.mock('@/i18n/routing', async () => {
    const React = await import('react');

    return {
        Link: React.forwardRef<
            HTMLAnchorElement,
            React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
        >(({ href, ...props }, ref) => <a ref={ref} href={href} {...props} />),
    };
});

vi.mock('@/components/problem-preview-image', () => ({
    ProblemPreviewImage: () => <span aria-hidden="true" />,
}));

import { HeroSection } from '@/components/hero-section';
import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';

function renderHero(title: string) {
    return render(
        <HeroSection
            ariaLabel="Hero"
            eyebrow="Etapa locală ONIA 2027: în ianuarie"
            title={title}
            subtitle="Probleme reale de machine learning."
            primaryLabel="Începe să exersezi"
            primaryHref="/problems"
            secondaryLabel={null}
            secondaryHref={null}
            locale="ro"
            totalProblems={119}
            totalCompetitions={25}
            problemsLabel="Probleme disponibile"
            competitionsLabel="Competiții"
            spotlight={null}
        />,
    );
}

const season = (message: string) => message.replace('{season}', '2027');

describe('HeroSection headline', () => {
    afterEach(cleanup);

    it('never splits "Pregătește-te" at its hyphen', () => {
        const title = season(roMessages.hero.oniaTitle);
        renderHero(title);

        const headline = screen.getByRole('heading', { level: 1, name: title });
        const whole = [...headline.querySelectorAll('.whitespace-nowrap')].map(
            (piece) => piece.textContent,
        );

        expect(title).toBe('Pregătește-te pentru ONIA 2027');
        expect(whole).toEqual(['Pregătește-te', 'ONIA 2027']);
    });

    it('carries the width its size must make room for', () => {
        renderHero(season(roMessages.hero.oniaTitle));

        const headline = screen.getByRole('heading', { level: 1 });
        expect(headline).toHaveClass('home-hero-title');
        // "Pregătește-te" is 7.87em wide in the display face; the estimate may not be less.
        const unit = Number(headline.style.getPropertyValue('--title-unit-em'));
        expect(unit).toBeGreaterThanOrEqual(7.87);
        expect(unit).toBeLessThan(8.3);
        // Its column is what the size is measured against.
        expect(headline.parentElement).toHaveClass('home-hero-copy');
    });

    it('asks for less room for a title of shorter words', () => {
        renderHero(season(enMessages.hero.oniaTitle));

        const headline = screen.getByRole('heading', { level: 1, name: 'Prepare for ONIA 2027' });
        // "ONIA 2027" is its widest piece: the English headline keeps the design's size.
        expect(Number(headline.style.getPropertyValue('--title-unit-em'))).toBeLessThan(6.6);
    });
});
