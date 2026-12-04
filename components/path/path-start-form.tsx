'use client';

import { useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Play } from 'lucide-react';

import { enrollInPath } from '@/lib/onia-path';

export type PathStartOption = { week: number; label: string };

/**
 * Starts the ONIA Path at the first week of a module, or moves the start there (task
 * T-10). The page reloads its data afterwards, so the "continue" card follows.
 */
export function PathStartForm({
    options,
    defaultWeek,
    labels,
}: {
    options: PathStartOption[];
    defaultWeek: number;
    labels: { choose: string; submit: string; error: string };
}) {
    const router = useRouter();
    const selectId = useId();
    const [week, setWeek] = useState(defaultWeek);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [refreshing, startTransition] = useTransition();
    const busy = saving || refreshing;

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setFailed(false);
        try {
            await enrollInPath(week);
            startTransition(() => router.refresh());
        } catch (error) {
            console.error('[Path] Starting the Path failed:', error);
            setFailed(true);
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <label
                    htmlFor={selectId}
                    className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]"
                >
                    {labels.choose}
                </label>
                <select
                    id={selectId}
                    value={week}
                    onChange={(event) => setWeek(Number(event.target.value))}
                    className="min-h-11 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 text-sm font-semibold text-[var(--platform-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                >
                    {options.map((option) => (
                        <option key={option.week} value={option.week}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </div>
            <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 dark:text-[var(--platform-on-accent)]"
            >
                {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {labels.submit}
            </button>
            {failed && (
                <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">
                    {labels.error}
                </p>
            )}
        </form>
    );
}
