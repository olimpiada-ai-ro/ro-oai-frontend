import { describe, expect, it } from 'vitest';

import { cn } from '@/lib/utils';

describe('the accent background and its text in cn', () => {
    const pair = 'hover:bg-accent hover:text-accent-foreground';

    // The accent's text is white in light mode and nearly black in dark mode: on any of these
    // the label vanished while the pointer was on it.
    it.each([
        'hover:bg-[var(--platform-paper-strong)]',
        'hover:bg-[color-mix(in_oklch,var(--platform-coral)_12%,var(--platform-paper))]',
        'hover:bg-red-500/10',
        'hover:bg-transparent',
        'hover:bg-accent/10',
    ])('both go when %s takes their place', (background) => {
        expect(cn(pair, background)).toBe(background);
    });

    it.each([
        'hover:bg-[var(--platform-violet)] hover:text-white',
        'hover:text-white hover:bg-[var(--platform-violet)]',
    ])('both go for another pair, in either order: %s', (other) => {
        expect(cn(pair, other)).toBe(other);
    });

    it.each(['focus', 'data-[selected=true]', 'dark:hover'])(
        'go by state, as here: %s',
        (state) => {
            const here = `${state}:bg-accent ${state}:text-accent-foreground`;
            expect(cn(here, `${state}:bg-white`)).toBe(`${state}:bg-white`);
            expect(cn(here, 'active:bg-white')).toBe(`${here} active:bg-white`);
        },
    );

    it('stay together otherwise', () => {
        expect(cn(pair, 'bg-white text-black')).toBe(`${pair} bg-white text-black`);
        expect(cn(pair, 'hover:bg-accent')).toBe('hover:text-accent-foreground hover:bg-accent');
    });

    it('leave the background when only the text is replaced', () => {
        expect(cn(pair, 'hover:text-white')).toBe('hover:bg-accent hover:text-white');
    });
});
