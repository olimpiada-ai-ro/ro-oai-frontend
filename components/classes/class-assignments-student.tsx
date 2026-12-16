import { ArrowRight, CalendarClock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { formatRomanianDateTime, type ClassAssignment } from '@/lib/classes';
import { getLocaleDirection } from '@/lib/i18n-config';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';

type Status = 'DONE_ON_TIME' | 'DONE_LATE' | 'IN_PROGRESS' | 'NOT_STARTED' | 'OVERDUE';

/** Where a student stands on an assignment, from their own numbers. */
export function assignmentStatus(assignment: ClassAssignment, now: number): Status {
    const solved = assignment.solved ?? 0;
    const onTime = assignment.solvedOnTime ?? 0;
    if (assignment.problemCount > 0 && solved >= assignment.problemCount) {
        return onTime >= assignment.problemCount ? 'DONE_ON_TIME' : 'DONE_LATE';
    }
    if (Date.parse(assignment.dueAt) < now) return 'OVERDUE';
    return solved > 0 ? 'IN_PROGRESS' : 'NOT_STARTED';
}

const STATUS_STYLE: Record<Status, string> = {
    DONE_ON_TIME:
        'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-100',
    DONE_LATE:
        'border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] text-[var(--platform-ink)]',
    IN_PROGRESS:
        'border-[var(--platform-violet)] bg-[var(--platform-paper)] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]',
    NOT_STARTED:
        'border-[var(--platform-line-strong)] bg-[var(--platform-paper)] text-[var(--platform-ink-muted-strong)]',
    OVERDUE:
        'border-red-700 bg-red-50 text-red-900 dark:border-red-400 dark:bg-red-950/50 dark:text-red-100',
};

/** A class's assignments as a student sees them, with their own progress (task T-16). */
export async function ClassAssignmentsStudent({
    assignments,
    locale,
}: {
    assignments: ClassAssignment[];
    locale: Locale;
}) {
    const t = await getTranslations('classes.assignments');
    const page = getLocaleDirection(locale);
    const now = Date.now();

    if (assignments.length === 0) {
        return <p className="text-sm text-[var(--platform-ink-muted)]">{t('emptyStudent')}</p>;
    }

    return (
        <ul className="space-y-4">
            {assignments.map((assignment) => {
                const status = assignmentStatus(assignment, now);
                const title = (locale === 'en' && assignment.titleEn) || assignment.title;
                const solved = assignment.solved ?? 0;
                return (
                    <li
                        key={assignment.id}
                        className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4 sm:p-5"
                    >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                                <h3
                                    dir={textDirection(title, page)}
                                    className="text-base font-bold text-[var(--platform-ink)]"
                                >
                                    {title}
                                </h3>
                                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--platform-ink-muted-strong)]">
                                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                                    <span>
                                        {status === 'OVERDUE' || Date.parse(assignment.dueAt) < now
                                            ? t('dueWas')
                                            : t('due')}{' '}
                                        <time dateTime={assignment.dueAt}>
                                            {formatRomanianDateTime(assignment.dueAt, locale)}
                                        </time>
                                    </span>
                                </p>
                            </div>
                            <span
                                className={`inline-flex shrink-0 items-center self-start border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.08em] ${STATUS_STYLE[status]}`}
                            >
                                {t(`status.${status}`)}
                            </span>
                        </div>
                        {assignment.note && (
                            <p
                                dir={textDirection(assignment.note, page)}
                                className="mt-3 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink)]"
                            >
                                {assignment.note}
                            </p>
                        )}
                        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold tabular-nums text-[var(--platform-ink)]">
                                    {t('ownProgress', {
                                        solved,
                                        total: assignment.problemCount,
                                    })}
                                </p>
                                <div
                                    className="mt-2 h-2 max-w-sm border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)]"
                                    aria-hidden="true"
                                >
                                    <div
                                        className="h-full bg-[var(--platform-violet)]"
                                        style={{
                                            width: `${
                                                assignment.problemCount > 0
                                                    ? Math.min(
                                                          100,
                                                          (100 * solved) / assignment.problemCount,
                                                      )
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                            </div>
                            <Link
                                href={`/problem-sets/${assignment.slug}`}
                                className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                            >
                                {t('openSet')}
                                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                            </Link>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
