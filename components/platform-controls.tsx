'use client';

import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { platformErrorText, platformSecondaryButton } from '@/components/platform-control-styles';
import { platformSans } from '@/lib/platform-fonts';
import { cn } from '@/lib/utils';

/** A confirmation before something that cannot be undone, or that others will notice. */
export function PlatformConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    cancelLabel,
    onConfirm,
    pending = false,
    error = null,
    destructive = false,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    description: ReactNode;
    confirmLabel: string;
    cancelLabel: string;
    onConfirm: () => void;
    pending?: boolean;
    error?: string | null;
    destructive?: boolean;
}) {
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (!pending) onOpenChange(next);
            }}
        >
            <AlertDialogContent
                className={cn(
                    platformSans.className,
                    'platform-overlay-surface w-[calc(100%-2rem)] max-w-lg rounded-none border-2 border-[var(--platform-line-strong)] bg-[var(--platform-paper)] text-[var(--platform-ink)] shadow-[8px_8px_0_var(--platform-line)]',
                )}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className="leading-6 text-[var(--platform-ink-muted-strong)]">
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {error ? (
                    <p role="alert" className={platformErrorText}>
                        {error}
                    </p>
                ) : null}
                <AlertDialogFooter className="gap-2 sm:space-x-0">
                    <AlertDialogCancel
                        disabled={pending}
                        className={cn(platformSecondaryButton, 'mt-0 rounded-none shadow-none')}
                    >
                        {cancelLabel}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        disabled={pending}
                        className={cn(
                            'min-h-11 rounded-none border border-[var(--platform-line-strong)] px-5 text-sm font-bold shadow-none',
                            destructive
                                ? 'bg-red-700 text-white hover:bg-red-800'
                                : 'bg-[var(--platform-violet)] text-white hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]',
                        )}
                        onClick={(event) => {
                            // Keep the dialog open until the request settles.
                            event.preventDefault();
                            onConfirm();
                        }}
                    >
                        {pending ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : null}
                        {confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
