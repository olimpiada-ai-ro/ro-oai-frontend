import { ArrowUpRight, Flame, Map, RotateCcw, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import { localizePath, localizedTitle } from '@/lib/onia-path';
import { getProblemContent } from '@/lib/problem-translations';
import { isolated, textDirection } from '@/lib/text-direction';
import type { Today } from '@/lib/today';
import type { Locale } from '@/lib/types';

const tileClassName =
    'group flex min-h-48 flex-col gap-3 border-b border-[color:var(--home-line)] px-5 py-7 last:border-b-0 sm:px-8 md:border-e xl:border-b-0 xl:px-10';
const linkTileClassName = `${tileClassName} outline-none transition-colors duration-200 hover:bg-[var(--home-paper)] focus-visible:bg-[var(--home-paper)] focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--home-coral)]`;
const eyebrowClassName =
    'flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--home-violet)]';
const titleClassName =
    'text-pretty text-xl font-semibold tracking-[-0.025em] text-[var(--home-ink)]';
const textClassName = 'text-sm leading-6 text-[color:var(--home-ink-muted)]';

/**
 * "Astăzi" (task T-27): the next thing to do for a signed-in student. Their last problem
 * with its best and last score, the problem to try next, their week on the ONIA Path and
 * their streak.
 */
export async function HomeTodayPanel({
    today,
    locale,
    firstProblemHref,
}: {
    today: Today;
    locale: Locale;
    firstProblemHref: string;
}) {
    const t = await getTranslations('today');
    const tDifficulty = await getTranslations('difficulty');
    const page = getLocaleDirection(locale);
    const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    const { lastProblem, nextProblem, path, streak } = today;
    const weekly = streak.mode === 'WEEKLY';

    const lastScore = (() => {
        if (!lastProblem) return null;
        if (lastProblem.lastStatus === 'PROCESSING') return t('continue.lastEvaluating');
        if (lastProblem.lastStatus === 'ERROR' || lastProblem.lastScore === null) {
            return t('continue.lastError');
        }
        return t('continue.last', { score: numbers.format(lastProblem.lastScore) });
    })();
    const best = lastProblem?.problem.lastAttemptedScore;

    const nextReason = nextProblem
        ? nextProblem.reason === 'SAME_TAG_HARDER'
            ? t('next.reasonSameTagHarder')
            : nextProblem.reason === 'PATH'
              ? t('next.reasonPath')
              : t('next.reasonRecommended')
        : null;
    const lastTitle = lastProblem ? getProblemContent(lastProblem.problem, locale).title : '';
    const nextTitle = nextProblem ? getProblemContent(nextProblem.problem, locale).title : '';
    // Before a first submission, the first tile already points to Problem 0; when that is
    // also the suggested next problem, the panel shows it once.
    const nextRepeatsFirst =
        !lastProblem &&
        nextProblem !== null &&
        `/problems/${nextProblem.problem.id}` === firstProblemHref;

    return (
        <section
            aria-labelledby="home-today-heading"
            className="border-b border-[color:var(--home-line)] bg-[var(--home-paper-strong)]"
        >
            <div className="mx-auto max-w-[90rem]">
                <div className="flex flex-col gap-1 border-b border-[color:var(--home-line)] px-5 py-5 sm:px-8 xl:px-10">
                    <h2
                        id="home-today-heading"
                        className="home-display text-2xl tracking-[-0.03em] text-[var(--home-ink)]"
                    >
                        {t('title')}
                    </h2>
                    <p className={textClassName}>{t('subtitle')}</p>
                </div>
                <ul
                    className={`grid md:grid-cols-2 ${nextRepeatsFirst ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}
                >
                    <li className="contents">
                        {lastProblem ? (
                            <Link
                                href={`/problems/${lastProblem.problem.id}`}
                                className={linkTileClassName}
                            >
                                <p className={eyebrowClassName}>
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    {t('continue.eyebrow')}
                                </p>
                                <p dir={textDirection(lastTitle, page)} className={titleClassName}>
                                    {lastTitle}
                                </p>
                                <p className={textClassName}>
                                    {best !== null && best !== undefined
                                        ? t('continue.best', { score: numbers.format(best) })
                                        : t('continue.noScore')}
                                    {' · '}
                                    {lastScore}
                                </p>
                                <ArrowUpRight
                                    className="mt-auto h-5 w-5 text-[var(--home-violet)] transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1 rtl:-rotate-90 rtl:group-hover:-translate-x-1"
                                    aria-hidden="true"
                                />
                            </Link>
                        ) : (
                            <Link href={firstProblemHref} className={linkTileClassName}>
                                <p className={eyebrowClassName}>
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    {t('continue.firstEyebrow')}
                                </p>
                                <p className={titleClassName}>{t('continue.firstTitle')}</p>
                                <p className={textClassName}>{t('continue.firstText')}</p>
                            </Link>
                        )}
                    </li>
                    {!nextRepeatsFirst && (
                        <li className="contents">
                            {nextProblem ? (
                                <Link
                                    href={`/problems/${nextProblem.problem.id}`}
                                    className={linkTileClassName}
                                >
                                    <p className={eyebrowClassName}>
                                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                                        {t('next.eyebrow')}
                                    </p>
                                    <p
                                        dir={textDirection(nextTitle, page)}
                                        className={titleClassName}
                                    >
                                        {nextTitle}
                                    </p>
                                    <p className={textClassName}>
                                        {nextReason} ·{' '}
                                        {tDifficulty(nextProblem.problem.difficulty.toLowerCase())}
                                    </p>
                                </Link>
                            ) : (
                                <div className={tileClassName}>
                                    <p className={eyebrowClassName}>
                                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                                        {t('next.eyebrow')}
                                    </p>
                                    <p className={titleClassName}>{t('next.allSolved')}</p>
                                </div>
                            )}
                        </li>
                    )}
                    <li className="contents">
                        <Link href="/roadmap" className={linkTileClassName}>
                            <p className={eyebrowClassName}>
                                <Map className="h-4 w-4" aria-hidden="true" />
                                {path
                                    ? t('path.week', {
                                          week: path.enrollment.currentWeek,
                                          total: path.totalWeeks,
                                      })
                                    : t('path.eyebrow')}
                            </p>
                            {path ? (
                                <>
                                    <p className={titleClassName}>
                                        {path.scheduled
                                            ? t('path.module', {
                                                  position: path.scheduled.position,
                                                  title: isolated(
                                                      localizePath(path.scheduled, locale).title,
                                                      page,
                                                  ),
                                              })
                                            : t('path.title')}
                                    </p>
                                    <p className={textClassName}>
                                        {path.next
                                            ? t('path.nextStep', {
                                                  title: isolated(
                                                      localizedTitle(path.next, locale) ??
                                                          t('path.untitled'),
                                                      page,
                                                  ),
                                              })
                                            : t('path.finished')}
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className={titleClassName}>{t('path.startTitle')}</p>
                                    <p className={textClassName}>{t('path.startText')}</p>
                                </>
                            )}
                        </Link>
                    </li>
                    <li className="contents">
                        <div className={tileClassName}>
                            <p className={eyebrowClassName}>
                                <Flame className="h-4 w-4" aria-hidden="true" />
                                {t('streak.eyebrow')}
                            </p>
                            <p className={titleClassName}>
                                {streak.current > 0
                                    ? t(weekly ? 'streak.weeks' : 'streak.days', {
                                          count: streak.current,
                                      })
                                    : t('streak.none')}
                            </p>
                            <p className={textClassName}>
                                {streak.activeToday
                                    ? t(weekly ? 'streak.doneThisWeek' : 'streak.doneToday')
                                    : streak.atRisk
                                      ? t(weekly ? 'streak.atRiskWeek' : 'streak.atRisk')
                                      : t(weekly ? 'streak.startWeek' : 'streak.start')}
                                {streak.longest > 0 && (
                                    <>
                                        {' '}
                                        {t(weekly ? 'streak.longestWeeks' : 'streak.longest', {
                                            count: streak.longest,
                                        })}
                                    </>
                                )}
                            </p>
                        </div>
                    </li>
                </ul>
            </div>
        </section>
    );
}
