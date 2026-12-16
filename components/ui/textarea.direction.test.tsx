import '@testing-library/jest-dom/vitest';

import { DirectionProvider } from '@radix-ui/react-direction';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Textarea } from '@/components/ui/textarea';

function typed(value: string, page: 'ltr' | 'rtl', dir?: 'ltr' | 'rtl') {
    const { container } = render(
        <DirectionProvider dir={page}>
            <Textarea value={value} onChange={() => {}} dir={dir} />
        </DirectionProvider>,
    );
    return container.querySelector('textarea')!;
}

describe('a textarea on a right-to-left page', () => {
    it('runs what is typed in the direction of its own words, not of its first letter', () => {
        expect(typed('I like machine learning, maths and chess (a lot).', 'rtl')).toHaveAttribute(
            'dir',
            'ltr',
        );
        expect(typed('Python هي اللغة التي أكتب بها حلولي.', 'rtl')).toHaveAttribute('dir', 'rtl');
        expect(typed('أحب تعلم الآلة.', 'ltr')).toHaveAttribute('dir', 'rtl');
    });

    it('runs as the page does while there is nothing to read', () => {
        expect(typed('', 'rtl')).not.toHaveAttribute('dir');
        expect(typed('42', 'rtl')).not.toHaveAttribute('dir');
    });

    it('keeps a direction it is given', () => {
        expect(typed('I like chess.', 'rtl', 'rtl')).toHaveAttribute('dir', 'rtl');
    });
});
