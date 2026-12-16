// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import postcss from 'postcss';
import type { ReactElement } from 'react';
import tailwindcss from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';

import tailwindConfig from '@/tailwind.config';

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from './alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog';

/** Renders with its classes as the site's Tailwind builds them (jsdom's window is 1024 wide). */
async function renderStyled(element: ReactElement) {
    render(element);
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

describe('the width names', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
    });

    // Dialogs, sheets and text blocks across the site are written for these sizes. Until
    // December 2026 the site gave sm to 2xl the page widths (640 to 1440 pixels) instead.
    // jsdom gives lengths in pixels, 16 to the rem.
    it.each([
        ['max-w-sm', '24rem', '384px'],
        ['max-w-md', '28rem', '448px'],
        ['max-w-lg', '32rem', '512px'],
        ['max-w-xl', '36rem', '576px'],
        ['max-w-2xl', '42rem', '672px'],
        ['max-w-3xl', '48rem', '768px'],
        ['max-w-4xl', '56rem', '896px'],
        ['max-w-5xl', '64rem', '1024px'],
    ])("%s is Tailwind's %s", async (name, _rem, width) => {
        await renderStyled(<p className={name}>Text</p>);
        expect(getComputedStyle(screen.getByText('Text')).maxWidth).toBe(width);
    });

    it('keeps a dialog to 32rem unless it asks for more', async () => {
        await renderStyled(
            <Dialog open>
                <DialogContent>
                    <DialogTitle>Title</DialogTitle>
                    <DialogDescription>Description</DialogDescription>
                </DialogContent>
            </Dialog>,
        );
        expect(getComputedStyle(screen.getByRole('dialog')).maxWidth).toBe('512px');
    });

    it('gives a dialog the width it asks for', async () => {
        // As the picture dialog of the settings page does.
        await renderStyled(
            <Dialog open>
                <DialogContent className="max-w-xl">
                    <DialogTitle>Title</DialogTitle>
                    <DialogDescription>Description</DialogDescription>
                </DialogContent>
            </Dialog>,
        );
        expect(getComputedStyle(screen.getByRole('dialog')).maxWidth).toBe('576px');
    });

    it('keeps a confirmation to 32rem', async () => {
        await renderStyled(
            <AlertDialog open>
                <AlertDialogContent>
                    <AlertDialogTitle>Title</AlertDialogTitle>
                    <AlertDialogDescription>Description</AlertDialogDescription>
                </AlertDialogContent>
            </AlertDialog>,
        );
        expect(getComputedStyle(screen.getByRole('alertdialog')).maxWidth).toBe('512px');
    });
});
