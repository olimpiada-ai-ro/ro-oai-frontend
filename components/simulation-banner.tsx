'use client';

import * as React from 'react';
import { ArrowRight, Timer } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { formatCountdown, remainingMs } from '@/lib/simulation';

export type RunningSimulation = {
    competitionId: number;
    endsAt: string;
    serverTime: string;
};

/**
 * Shown on the problems of a competition while the student simulates it (task T-07), with
 * the time left and a way back to the simulation.
 */
export function SimulationBanner({ simulation }: { simulation: RunningSimulation }) {
    const t = useTranslations('simulation');
    const [clock, setClock] = React.useState<{ nowMs: number; offsetMs: number } | null>(null);

    React.useEffect(() => {
        const offsetMs = Date.parse(simulation.serverTime) - Date.now();
        setClock({ nowMs: Date.now(), offsetMs });
        const interval = window.setInterval(() => setClock({ nowMs: Date.now(), offsetMs }), 1000);
        return () => window.clearInterval(interval);
    }, [simulation.serverTime]);

    const left = clock ? remainingMs(simulation.endsAt, clock.nowMs, clock.offsetMs) : null;

    return (
        <aside
            className="mb-6 flex flex-col gap-3 border border-[var(--platform-violet)] bg-[color-mix(in_oklch,var(--platform-violet)_8%,var(--platform-paper))] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            aria-label={t('banner')}
        >
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--platform-ink)]">
                <Timer className="h-4 w-4 text-[var(--platform-violet)]" aria-hidden="true" />
                {t('banner')}
                <span className="font-mono tabular-nums text-[var(--platform-violet)]" role="timer">
                    {left === null ? '–:––' : left === 0 ? t('timeUp') : formatCountdown(left)}
                </span>
            </p>
            <Link
                href={`/competitions/${simulation.competitionId}`}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
            >
                {t('bannerLink')}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
        </aside>
    );
}
