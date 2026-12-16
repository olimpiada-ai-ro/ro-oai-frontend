'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useId, useState } from 'react';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import type { RatedRound } from '@/lib/rating';
import { textDirection } from '@/lib/text-direction';
import { cn } from '@/lib/utils';

/** The rated round to take part in next (task RT-10): under way now, or the next to start. */
export function NextRatedRound({ round, className }: { round: RatedRound; className?: string }) {
    const t = useTranslations('rating');
    const locale = useLocale();
    const format = useFormatter();
    const headingId = useId();
    const name = locale === 'en' && round.nameEn ? round.nameEn : round.name;
    const page = useDirection();
    const [now] = useState(() => Date.now());
    const running = new Date(round.start).getTime() <= now;
    const date = format.dateTime(new Date(running ? round.end : round.start), {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
    return (
        <section
            aria-labelledby={headingId}
            className={cn('flex items-center justify-between gap-4', className)}
        >
            <div className="flex min-w-0 items-start gap-3">
                <CalendarClock
                    className="mt-0.5 size-5 shrink-0 text-[var(--platform-violet)]"
                    aria-hidden="true"
                />
                <div className="min-w-0">
                    <h3
                        id={headingId}
                        className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--platform-ink-muted)]"
                    >
                        {t(running ? 'nextRound.running' : 'nextRound.upcoming')}
                    </h3>
                    <p
                        dir={textDirection(name, page)}
                        className="mt-1 font-semibold text-[var(--platform-ink)]"
                    >
                        {name}
                    </p>
                    <p className="text-sm text-[var(--platform-ink-muted)]">
                        {t(running ? 'nextRound.ends' : 'nextRound.starts', { date })}
                        {round.weight < 1 ? ` · ${t('countsHalf')}` : null}
                    </p>
                </div>
            </div>
            <Link
                href={`/competitions/${round.competitionId}`}
                className="inline-flex size-11 shrink-0 items-center justify-center whitespace-nowrap bg-[var(--platform-violet)] text-sm font-semibold text-white hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)] sm:w-auto sm:px-4"
            >
                <span className="sr-only sm:not-sr-only">{t('nextRound.open')}</span>
                <ArrowRight className="size-5 rtl:rotate-180 sm:hidden" aria-hidden="true" />
            </Link>
        </section>
    );
}
