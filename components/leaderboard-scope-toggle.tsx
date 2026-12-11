'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

export type LeaderboardScope = 'all' | 'season';

/**
 * All time or this season (task T-12), as radio buttons.
 */
export function LeaderboardScopeToggle({
    scope,
    season,
    onChange,
}: {
    scope: LeaderboardScope;
    /** The season's label, such as "2026–2027". */
    season: string;
    onChange: (scope: LeaderboardScope) => void;
}) {
    const t = useTranslations('leaderboard.scope');
    const options: { value: LeaderboardScope; label: string }[] = [
        { value: 'all', label: t('all') },
        { value: 'season', label: t('season', { season }) },
    ];
    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={t('ariaLabel')}
                className="inline-flex flex-wrap border border-[var(--platform-line-strong)] bg-[var(--platform-paper)]"
            >
                {options.map((option) => {
                    const selected = option.value === scope;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => onChange(option.value)}
                            className={cn(
                                'min-h-11 px-2.5 text-sm font-semibold sm:px-4 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--platform-violet)]',
                                selected
                                    ? 'bg-[var(--platform-violet)] text-white dark:text-[var(--platform-on-accent)]'
                                    : 'text-[var(--platform-ink-muted-strong)] hover:bg-[var(--platform-paper-strong)] hover:text-[var(--platform-ink)]',
                            )}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
            {scope === 'season' ? (
                <p className="text-sm text-[var(--platform-ink-muted)]">{t('seasonHint')}</p>
            ) : null}
        </div>
    );
}
