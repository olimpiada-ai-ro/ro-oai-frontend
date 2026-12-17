// @vitest-environment jsdom
import { DirectionProvider } from '@radix-ui/react-direction';
import { cleanup, render, screen } from '@testing-library/react';
import postcss from 'postcss';
import type { ReactElement } from 'react';
import tailwindcss from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';

import tailwindConfig from '@/tailwind.config';

import { Progress } from './progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { Switch } from './switch';

/** Renders on a page in the given direction, with its classes as Tailwind builds them. */
async function renderStyled(element: ReactElement, direction: 'ltr' | 'rtl') {
    document.documentElement.dir = direction;
    // As the locale layout does.
    render(<DirectionProvider dir={direction}>{element}</DirectionProvider>);
    const { css } = await postcss([
        tailwindcss({
            ...tailwindConfig,
            content: [{ raw: document.body.innerHTML, extension: 'html' }],
        }),
    ]).process('@tailwind utilities', { from: undefined });
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
}

describe('shared components on a right-to-left page', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
        document.documentElement.removeAttribute('dir');
    });

    it.each([
        ['ltr', '1.25rem'],
        // It starts on the right there: the same move would take it out of its track.
        ['rtl', '-1.25rem'],
    ])('a switch moves its knob along the track when on: %s', async (direction, offset) => {
        await renderStyled(<Switch checked />, direction as 'ltr' | 'rtl');
        const knob = screen.getByRole('switch').firstElementChild!;
        expect(getComputedStyle(knob).getPropertyValue('--tw-translate-x')).toBe(offset);
    });

    it.each([
        ['ltr', ''],
        // Turned round: the bar inside it is moved, not drawn from the right.
        ['rtl', '-1'],
    ])('a progress bar fills from where the page begins: %s', async (direction, scale) => {
        await renderStyled(<Progress value={40} />, direction as 'ltr' | 'rtl');
        const bar = screen.getByRole('progressbar');
        expect(getComputedStyle(bar).getPropertyValue('--tw-scale-x')).toBe(scale);
    });

    it.each([
        ['ltr', 'left'],
        ['rtl', 'right'],
    ])(
        'a list of choices marks the chosen one where its text begins: %s',
        async (direction, side) => {
            await renderStyled(
                <Select open defaultValue="a">
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="a">Alba</SelectItem>
                    </SelectContent>
                </Select>,
                direction as 'ltr' | 'rtl',
            );
            const mark = screen.getByRole('option').firstElementChild!;
            const style = getComputedStyle(mark);
            expect(side === 'left' ? style.left : style.right).toBe('8px');
        },
    );
});
