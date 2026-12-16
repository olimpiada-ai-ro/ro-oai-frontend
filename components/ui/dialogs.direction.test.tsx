// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { cleanup, render, screen } from '@testing-library/react';
import postcss from 'postcss';
import type { ReactElement } from 'react';
import tailwindcss from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';

import tailwindConfig from '@/tailwind.config';

import { Alert, AlertDescription } from './alert';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from './alert-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from './dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet';

type Direction = 'ltr' | 'rtl';

/**
 * Renders on a page in the given direction, with the site's own styles and its classes as
 * Tailwind builds them. The window is 1024 pixels wide, so `sm:` applies.
 */
async function renderStyled(element: ReactElement, direction: Direction) {
    document.documentElement.dir = direction;
    render(element);
    const classes = [...document.querySelectorAll('[class]')].map((one) =>
        one.getAttribute('class'),
    );
    const { css } = await postcss([
        tailwindcss({
            ...tailwindConfig,
            content: [{ raw: classes.join(' '), extension: 'html' }],
        }),
    ]).process('@tailwind base; @tailwind utilities;', { from: undefined });
    const style = document.createElement('style');
    style.textContent = `${css}\n${readFileSync('app/globals.css', 'utf8')}`;
    document.head.append(style);
}

const buttons = (
    <>
        <button type="button">Cancel</button>
        <button type="button">Leave</button>
    </>
);

const dialog = (
    <Dialog open>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Leave the round?</DialogTitle>
                <DialogDescription>You can join again.</DialogDescription>
            </DialogHeader>
            <DialogFooter>{buttons}</DialogFooter>
        </DialogContent>
    </Dialog>
);

const confirmation = (
    <AlertDialog open>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Leave the round?</AlertDialogTitle>
                <AlertDialogDescription>You can join again.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>{buttons}</AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
);

afterEach(() => {
    cleanup();
    document.head.innerHTML = '';
    document.documentElement.removeAttribute('dir');
});

describe.each([
    ['a dialog', dialog],
    ['a confirmation', confirmation],
])('%s on a right-to-left page', (_, element) => {
    it.each(['ltr', 'rtl'] as const)('begins its text where a line begins: %s', async (page) => {
        await renderStyled(element, page);
        const title = getComputedStyle(screen.getByText('Leave the round?').parentElement!);
        expect(title.direction).toBe(page);
        expect(title.textAlign).toBe('start');
    });

    // On the other side of the second button it would leave the two touching.
    it.each([
        ['ltr', { marginLeft: '8px', marginRight: '0px' }],
        ['rtl', { marginLeft: '0px', marginRight: '8px' }],
    ] as const)('leaves space between its two buttons: %s', async (page, between) => {
        await renderStyled(element, page);
        expect(getComputedStyle(screen.getByText('Leave'))).toMatchObject(between);
    });
});

describe('a panel on a right-to-left page', () => {
    const panel = (side: 'left' | 'right') => (
        <Sheet open>
            <SheetContent side={side}>
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>Pages</SheetDescription>
            </SheetContent>
        </Sheet>
    );

    // The header asks for the side its menu button is on: the left there.
    it.each([
        ['left', { left: '0px', right: 'auto', borderLeftWidth: '0px', borderRightWidth: '1px' }],
        ['right', { left: 'auto', right: '0px', borderLeftWidth: '1px', borderRightWidth: '0px' }],
    ] as const)('comes from the side it is asked for: the %s', async (side, place) => {
        await renderStyled(panel(side), 'rtl');
        expect(getComputedStyle(screen.getByRole('dialog'))).toMatchObject(place);
    });
});

describe('a notice on a right-to-left page', () => {
    it.each([
        ['ltr', { left: '16px' }, { paddingLeft: '28px' }],
        ['rtl', { right: '16px' }, { paddingRight: '28px' }],
    ] as const)('has its sign where its text begins: %s', async (page, sign, text) => {
        await renderStyled(
            <Alert>
                <svg data-testid="sign" />
                <AlertDescription>Sent.</AlertDescription>
            </Alert>,
            page,
        );
        expect(getComputedStyle(screen.getByTestId('sign'))).toMatchObject(sign);
        expect(getComputedStyle(screen.getByText('Sent.'))).toMatchObject(text);
    });
});
