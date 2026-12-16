import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from './alert-dialog';
import { Button } from './button';
import { Command, CommandItem, CommandList } from './command';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem } from './dropdown-menu';
import { Select, SelectContent, SelectItem } from './select';

/** The shared controls that show the theme's accent under the pointer or with the focus on them. */
const controls: [name: string, role: string, build: (className?: string) => ReactElement][] = [
    [
        'an outline button',
        'button',
        (className) => (
            <Button variant="outline" className={className}>
                Label
            </Button>
        ),
    ],
    [
        'a ghost button',
        'button',
        (className) => (
            <Button variant="ghost" className={className}>
                Label
            </Button>
        ),
    ],
    [
        'a link drawn as a button',
        'link',
        (className) => (
            <Button asChild variant="outline" className={className}>
                <a href="/">Label</a>
            </Button>
        ),
    ],
    [
        'the cancel button of a confirmation',
        'button',
        (className) => (
            <AlertDialog open>
                <AlertDialogContent>
                    <AlertDialogTitle>Title</AlertDialogTitle>
                    <AlertDialogDescription>Description</AlertDialogDescription>
                    <AlertDialogCancel className={className}>Label</AlertDialogCancel>
                </AlertDialogContent>
            </AlertDialog>
        ),
    ],
    [
        'a menu entry',
        'menuitem',
        (className) => (
            <DropdownMenu open>
                <DropdownMenuContent>
                    <DropdownMenuItem className={className}>Label</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        ),
    ],
    [
        'a choice in a list',
        'option',
        (className) => (
            <Select open>
                <SelectContent>
                    <SelectItem value="a" className={className}>
                        Label
                    </SelectItem>
                </SelectContent>
            </Select>
        ),
    ],
    [
        'a search result',
        'option',
        (className) => (
            <Command>
                <CommandList>
                    <CommandItem className={className}>Label</CommandItem>
                </CommandList>
            </Command>
        ),
    ],
];

describe('the accent of the shared controls', () => {
    afterEach(cleanup);

    /** The control's accent classes, each with the state it is for. */
    const accentOf = (role: string) =>
        [...screen.getByRole(role, { name: 'Label' }).classList].filter((name) =>
            /(?:bg|text)-accent/.test(name),
        );

    it.each(controls)('%s: background and text are for the same state', (_name, role, build) => {
        render(build());
        const accent = accentOf(role);
        const state = accent[0]?.replace('bg-accent', '');
        expect(accent).toEqual([`${state}bg-accent`, `${state}text-accent-foreground`]);
    });

    // The label used to keep the accent's text colour: white on a pale button.
    it.each(controls)('%s: none of it stays next to another background', (_name, role, build) => {
        render(build('hover:bg-white focus:bg-white data-[selected=true]:bg-white'));
        expect(accentOf(role)).toEqual([]);
    });
});
