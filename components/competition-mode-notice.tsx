'use client';

import { useId } from 'react';
import { Info, Lock, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useCompetitionData } from '@/components/competition-data-provider';

const CLOSED = ['problems', 'path', 'theory', 'editorials', 'articles'] as const;

/** Explains the global practice restrictions while competition mode is enabled. */
export function CompetitionModeNotice() {
    const tMode = useTranslations('competitionMode');
    const titleId = useId();
    const { isAnyCompetitionOngoing } = useCompetitionData();

    if (!isAnyCompetitionOngoing) return null;

    return (
        <aside
            aria-labelledby={titleId}
            className="border border-[var(--platform-line-strong)] bg-[color-mix(in_oklch,var(--platform-citron)_16%,var(--platform-paper))] p-4 shadow-[4px_4px_0_color-mix(in_oklch,var(--platform-violet)_25%,transparent)] sm:p-5"
        >
            <div className="flex gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--platform-violet)] text-[var(--platform-paper)]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 id={titleId} className="text-sm font-bold text-[var(--platform-ink)]">
                            {tMode('title')}
                        </h2>
                        <span className="inline-flex min-h-6 items-center gap-1.5 bg-[var(--platform-coral)] px-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--platform-on-accent)]">
                            <span className="h-1.5 w-1.5 bg-current" aria-hidden="true" />
                            {tMode('badge')}
                        </span>
                    </div>
                    <p className="mt-2 max-w-4xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {tMode('description')}
                    </p>
                    <p className="mt-3 text-xs font-bold text-[var(--platform-ink)]">
                        {tMode('closedLabel')}
                    </p>
                    <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[var(--platform-ink-muted-strong)]">
                        {CLOSED.map((key) => (
                            <li key={key} className="flex items-center gap-1.5">
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                {tMode(`closed.${key}`)}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 flex items-start gap-1.5 text-xs font-medium text-[var(--platform-ink-muted-strong)]">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {tMode('open')}
                    </p>
                </div>
            </div>
        </aside>
    );
}
