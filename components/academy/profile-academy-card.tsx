import { ArrowUpRight, BookOpenCheck, Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import type { AcademyProgressView } from '@/lib/academy-progress';
import { formatRomanianDate } from '@/lib/classes';
import { ACADEMY_SITE_URL } from '@/lib/sister-sites';
import { getLocaleDirection } from '@/lib/i18n-config';
import type { Locale } from '@/lib/types';
import { textDirection } from '@/lib/text-direction';

/**
 * Academia AI progress on the student's own profile (task T-22). Only they see it, and
 * it is kept apart from XP, rating and rankings: learning is not a competition (UX-13).
 */
export function ProfileAcademyCard({ progress }: { progress: AcademyProgressView }) {
    const t = useTranslations('academyProgress');
    const locale = useLocale();
    const started = progress.available && progress.lessonsCompleted > 0;

    return (
        <section
            aria-labelledby="profile-academy-heading"
            className="platform-panel bg-[var(--platform-paper)]"
        >
            <header className="flex items-start gap-3 border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
                <BookOpenCheck
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 text-[var(--platform-violet)]"
                />
                <div className="min-w-0">
                    <h2
                        id="profile-academy-heading"
                        className="text-lg font-semibold text-[var(--platform-ink)]"
                    >
                        {t('title')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('description')}
                    </p>
                </div>
            </header>

            <div className="space-y-5 px-4 py-5 sm:px-6">
                {!progress.available ? (
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t('unavailable')}
                    </p>
                ) : !started ? (
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">{t('empty')}</p>
                ) : (
                    <>
                        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                            <div>
                                <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted)]">
                                    {t('lessons')}
                                </dt>
                                <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--platform-ink)]">
                                    {progress.lessonsCompleted}
                                </dd>
                            </div>
                            {progress.courses && (
                                <div>
                                    <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted)]">
                                        {t('coursesFinished')}
                                    </dt>
                                    <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--platform-ink)]">
                                        {progress.coursesFinished}
                                    </dd>
                                </div>
                            )}
                            {progress.lastCompletedAt && (
                                <div>
                                    <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted)]">
                                        {t('lastLesson')}
                                    </dt>
                                    <dd className="mt-1 text-base font-semibold text-[var(--platform-ink)]">
                                        <time dateTime={progress.lastCompletedAt}>
                                            {formatRomanianDate(progress.lastCompletedAt, locale)}
                                        </time>
                                    </dd>
                                </div>
                            )}
                        </dl>

                        {progress.courses === null ? (
                            <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                                {t('titlesUnavailable')}
                            </p>
                        ) : (
                            <ul className="divide-y divide-[var(--platform-line)] border-y border-[var(--platform-line)]">
                                {progress.courses.map((course) => (
                                    <li key={course.id} className="py-3">
                                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                            <a
                                                href={course.url}
                                                dir={textDirection(
                                                    course.title,
                                                    getLocaleDirection(locale as Locale),
                                                )}
                                                className="text-sm font-semibold text-[var(--platform-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                                            >
                                                {course.title}
                                            </a>
                                            <p className="flex items-center gap-1.5 text-sm tabular-nums text-[var(--platform-ink-muted-strong)]">
                                                {course.finished && (
                                                    <Check
                                                        className="h-4 w-4 text-[var(--platform-violet)]"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                {course.finished
                                                    ? t('courseFinished', { total: course.total })
                                                    : t('courseProgress', {
                                                          done: course.done,
                                                          total: course.total,
                                                      })}
                                            </p>
                                        </div>
                                        <div
                                            className="mt-2 h-1.5 bg-[var(--platform-paper-strong)]"
                                            aria-hidden="true"
                                        >
                                            <div
                                                className="h-full bg-[var(--platform-violet)]"
                                                style={{
                                                    width: `${Math.min(100, (100 * course.done) / Math.max(1, course.total))}%`,
                                                }}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}

                <a
                    href={ACADEMY_SITE_URL}
                    className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--platform-violet-strong)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:text-[var(--platform-violet)]"
                >
                    {started ? t('continue') : t('start')}
                    <ArrowUpRight className="h-4 w-4 rtl:-rotate-90" aria-hidden="true" />
                </a>
            </div>
        </section>
    );
}
