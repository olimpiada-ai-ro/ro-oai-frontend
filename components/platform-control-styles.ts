import { cn } from '@/lib/utils';

/**
 * Class names shared by the class pages (task T-16) and the theory trainer (task T-17).
 * A plain module, so server components can use them as well: a constant imported from a
 * client module reaches a server component as a reference, not as its text.
 */

const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2';

export const platformPrimaryButton = cn(
    'inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 dark:text-[var(--platform-on-accent)]',
    focusRing,
);

export const platformSecondaryButton = cn(
    'inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-4 text-sm font-semibold text-[var(--platform-ink)] transition-colors hover:bg-[var(--platform-paper-strong)] disabled:cursor-not-allowed disabled:opacity-60',
    focusRing,
);

export const platformDangerButton = cn(
    'inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40',
    focusRing,
);

export const platformField =
    'min-h-11 w-full border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 text-sm text-[var(--platform-ink)] placeholder:text-[var(--platform-ink-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]';

export const platformFieldLabel =
    'text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]';

export const platformPanel =
    'border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] shadow-[5px_5px_0_var(--platform-line)]';

export const platformErrorText = 'text-sm font-semibold text-red-700 dark:text-red-300';
