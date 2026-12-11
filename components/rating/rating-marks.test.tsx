import '@testing-library/jest-dom/vitest';

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RatingChip } from '@/components/rating/rating-chip';
import { ratingMarkShape, RatingMarks, ratingMarksWidth } from '@/components/rating/rating-marks';
import { RATING_TITLES } from '@/lib/rating';

describe('RatingMarks', () => {
    it('tells every title apart by shape and count, without colour', () => {
        const marks = RATING_TITLES.map((title) => {
            const { shape, count } = ratingMarkShape(title);
            return `${count} ${shape}`;
        });
        expect(marks).toEqual([
            '1 square',
            '2 square',
            '3 square',
            '1 diamond',
            '2 diamond',
            '1 star',
            '2 star',
            '3 star',
        ]);
    });

    it('draws as many marks as it says, in the width it says', () => {
        for (const title of RATING_TITLES) {
            const { container } = render(<RatingMarks title={title} size={10} />);
            const svg = container.querySelector('svg');
            expect(svg?.children).toHaveLength(ratingMarkShape(title).count);
            expect(svg).toHaveAttribute('width', String(ratingMarksWidth(title, 10)));
            expect(svg).toHaveAttribute('aria-hidden', 'true');
        }
    });
});

describe('RatingChip', () => {
    it('reads the title out when it only shows the number', () => {
        const { container } = render(<RatingChip rating={2113} titleName="Candidat Maestru" />);
        expect(container.firstElementChild).toHaveAttribute(
            'data-rating-title',
            'CANDIDATE_MASTER',
        );
        expect(container).toHaveTextContent('2113Candidat Maestru');
        expect(container.querySelector('.sr-only')).toHaveTextContent('Candidat Maestru');
        expect(container.firstElementChild).toHaveAttribute('title', 'Candidat Maestru');
    });

    it('shows the title alone where the number is already there', () => {
        const { container } = render(
            <RatingChip rating={2113} titleName="Candidat Maestru" showRating={false} showName />,
        );
        expect(container).toHaveTextContent(/^Candidat Maestru$/);
        expect(container.querySelector('.sr-only')).toBeNull();
    });

    it('fills the highest title', () => {
        const { container } = render(<RatingChip rating={2450} titleName="Mare Maestru" />);
        expect(container.firstElementChild?.className).toContain('bg-[var(--platform-citron)]');
    });
});
