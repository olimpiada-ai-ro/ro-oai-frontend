import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * `text-accent-foreground` can be read only on `bg-accent`. The shared buttons, menus and lists
 * set both for the pointer and the keyboard (`hover:bg-accent hover:text-accent-foreground`),
 * so another background for that state takes the text colour away too, and the label keeps its
 * own. Otherwise a button with a pale `hover:bg-…` of its own got a white label.
 */
const twMerge = extendTailwindMerge<'accent-background' | 'accent-text'>({
    extend: {
        classGroups: {
            'accent-background': ['bg-accent'],
            'accent-text': ['text-accent-foreground'],
        },
        conflictingClassGroups: {
            'accent-background': ['bg-color'],
            'accent-text': ['text-color'],
            'bg-color': ['accent-background', 'accent-text'],
            'text-color': ['accent-text'],
        },
        // `bg-accent/10` is another background too.
        conflictingClassGroupModifiers: {
            'accent-background': ['accent-text'],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function toIsoWithOffset(date: Date) {
    const pad = (n: number, len = 2) => String(n).padStart(len, '0');
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const offH = pad(Math.floor(abs / 60));
    const offM = pad(abs % 60);
    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${sign}${offH}:${offM}`;
}
