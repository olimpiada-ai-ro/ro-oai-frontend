import '@testing-library/jest-dom/vitest';

import { cleanup, render, screen } from '@testing-library/react';
import { m } from 'framer-motion';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { WithoutEntranceAnimations } from '@/components/without-entrance-animations';

// No animation code anywhere in this file: `m` elements stay as they were first drawn.
const page = (
    <WithoutEntranceAnimations>
        <m.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            Contestațiile tale
        </m.p>
    </WithoutEntranceAnimations>
);

describe('a page without entrance animations', () => {
    afterEach(() => {
        cleanup();
        document.body.innerHTML = '';
    });

    it('comes from the server with everything in sight, and not a word added', () => {
        document.body.innerHTML = renderToString(page);

        expect(screen.getByText('Contestațiile tale')).toHaveStyle({ opacity: 1 });
        expect(document.body.textContent).toBe('Contestațiile tale');
    });

    it('also shows at once what is added to it later', () => {
        const { rerender } = render(<WithoutEntranceAnimations>{null}</WithoutEntranceAnimations>);
        rerender(page);

        expect(screen.getByText('Contestațiile tale')).toHaveStyle({ opacity: 1 });
    });
});
