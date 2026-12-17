import { cn } from '@/lib/utils';

/**
 * The mark of "runs now": a dot in the signal colour. `pulse` adds a slow ring around it,
 * which stops for readers who asked for less motion. The dot only decorates a label that
 * says the same in words.
 */
export function LiveDot({ pulse = false, className }: { pulse?: boolean; className?: string }) {
    return (
        <span
            className={cn('relative inline-flex h-2 w-2 shrink-0', className)}
            aria-hidden="true"
            data-live-dot=""
        >
            {pulse ? (
                <span className="live-dot-ring absolute inset-0 rounded-full bg-[var(--live-signal)]" />
            ) : null}
            <span className="relative inline-flex h-full w-full rounded-full bg-[var(--live-signal)]" />
        </span>
    );
}
