import { ArrowRight, CheckCircle2, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import { localizePath, progressPercent, type PathModuleSummary } from '@/lib/onia-path';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

/** One module on the Path page: its weeks, summary and the student's progress (T-10). */
export async function PathModuleCard({
    module,
    locale,
    signedIn,
}: {
    module: PathModuleSummary;
    locale: string;
    signedIn: boolean;
}) {
    const t = await getTranslations('path');
    const { title, summary } = localizePath(module, locale);
    const page = getLocaleDirection(locale as Locale);
    const percent = progressPercent(module.progress);
    const done = module.status === 'DONE';

    return (
        <li>
            <Link
                href={`/roadmap/modules/${module.slug}`}
                className={cn(
                    'group grid gap-4 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 shadow-[5px_5px_0_var(--platform-line)] transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-[var(--platform-violet)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:items-start sm:px-6',
                    module.current && 'border-[var(--platform-violet)]',
                )}
                aria-label={t('moduleAriaLabel', { position: module.position, title })}
            >
                <span
                    className={cn(
                        'grid h-12 w-12 place-items-center border border-[var(--platform-line-strong)] font-mono text-lg font-bold',
                        done
                            ? 'bg-[var(--platform-citron)] text-[var(--platform-on-accent)]'
                            : 'bg-[var(--platform-paper-strong)] text-[var(--platform-violet)]',
                    )}
                    aria-hidden="true"
                >
                    {done ? (
                        <CheckCircle2 className="h-6 w-6" />
                    ) : (
                        String(module.position).padStart(2, '0')
                    )}
                </span>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                            {t('weeks', { from: module.weekFrom, to: module.weekTo })}
                        </p>
                        {module.current && (
                            <span className="inline-flex items-center gap-1 bg-[var(--platform-violet)] px-2 py-0.5 text-xs font-bold text-white dark:text-[var(--platform-on-accent)]">
                                <MapPin className="h-3 w-3" aria-hidden="true" />
                                {t('youAreHere')}
                            </span>
                        )}
                        {module.scheduled && !module.current && (
                            <span className="border border-[var(--platform-line-strong)] px-2 py-0.5 text-xs font-bold text-[var(--platform-ink-muted-strong)]">
                                {t('yourWeek')}
                            </span>
                        )}
                    </div>
                    <h3
                        dir={textDirection(title, page)}
                        className="mt-1 text-pretty text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)] group-hover:text-[var(--platform-violet-strong)] dark:group-hover:text-[var(--platform-violet)]"
                    >
                        {title}
                    </h3>
                    {summary && (
                        <p
                            dir={textDirection(summary, page)}
                            className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted)]"
                        >
                            {summary}
                        </p>
                    )}
                    {signedIn && module.progress.total > 0 && (
                        <div className="mt-4 max-w-md">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--platform-ink-muted-strong)]">
                                <span>{t(`status.${module.status}`)}</span>
                                <span className="tabular-nums">
                                    {t('stepsDone', {
                                        done: module.progress.done,
                                        total: module.progress.total,
                                    })}
                                </span>
                            </div>
                            <div
                                className="mt-1.5 h-2 bg-[var(--platform-line)]"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={percent}
                                aria-label={t('progressLabel', { title })}
                            >
                                <div
                                    className="h-full bg-[var(--platform-violet)]"
                                    style={{ width: `${percent}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>
                <span
                    className="hidden h-11 w-11 place-items-center border border-[var(--platform-line-strong)] text-[var(--platform-violet)] group-hover:border-[var(--platform-violet)] group-hover:bg-[var(--platform-violet)] group-hover:text-white sm:grid dark:group-hover:text-[var(--platform-on-accent)]"
                    aria-hidden="true"
                >
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </span>
            </Link>
        </li>
    );
}
