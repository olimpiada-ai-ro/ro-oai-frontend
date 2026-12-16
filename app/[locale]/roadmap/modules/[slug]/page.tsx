import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import { getTranslations } from 'next-intl/server';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    BookOpen,
    CheckCircle2,
    Circle,
    ExternalLink,
    FlaskConical,
    Library,
    RotateCcw,
    Route,
    Timer,
} from 'lucide-react';

import { authOptions } from '@/lib/auth';
import { getServerLocale, getServerLocaleDirection } from '@/lib/i18n-server';
import {
    fetchPathModule,
    isPathModuleSlug,
    localizePath,
    localizedTitle,
    progressPercent,
} from '@/lib/onia-path';
import { formatShortScore } from '@/lib/i18n-formatting';
import { getProblemContent } from '@/lib/problem-translations';
import { generatePathModuleMetadata } from '@/lib/seo/page-metadata';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

type PageProps = {
    params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const locale = await getServerLocale();
    const { slug } = await params;
    const result = isPathModuleSlug(slug) ? await fetchPathModule(slug) : null;
    return generatePathModuleMetadata(
        result?.kind === 'found' ? result.module : null,
        slug,
        locale,
    );
}

const sectionClassName =
    'mt-10 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] shadow-[5px_5px_0_var(--platform-line)]';
const sectionHeaderClassName =
    'flex items-center gap-2 border-b border-[var(--platform-line)] bg-[var(--platform-paper-strong)] px-5 py-4 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)] sm:px-7';
const rowClassName =
    'grid gap-3 border-b border-[var(--platform-line)] px-5 py-4 last:border-b-0 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto] sm:items-center sm:px-7';
const actionClassName =
    'inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-4 text-sm font-bold text-[var(--platform-ink)] transition-colors hover:border-[var(--platform-violet)] hover:bg-[var(--platform-paper-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2';

function DoneMark({ done, label }: { done: boolean; label: string }) {
    return done ? (
        <CheckCircle2
            className="h-6 w-6 text-[var(--platform-violet)]"
            role="img"
            aria-label={label}
        />
    ) : (
        <Circle className="h-6 w-6 text-[var(--platform-line-strong)]" aria-hidden="true" />
    );
}

/** One module of the ONIA Path: its lessons, problems, checkpoint and readings (T-10). */
export default async function PathModulePage({ params }: PageProps) {
    const { slug } = await params;
    if (!isPathModuleSlug(slug)) notFound();

    const t = await getTranslations('path');
    const tDifficulty = await getTranslations('difficulty');
    const locale = (await getServerLocale()) as Locale;
    const [session, result] = await Promise.all([
        getServerSession(authOptions),
        fetchPathModule(slug),
    ]);
    if (result.kind === 'not-found') notFound();

    const backLink = (
        <Link
            href="/roadmap"
            className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
        >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            {t('module.back')}
        </Link>
    );

    if (result.kind === 'error') {
        return (
            <PlatformPageShell>
                {backLink}
                <PlatformEmptyState
                    icon={AlertTriangle}
                    title={t('errorLoading')}
                    action={
                        <Link
                            href={`/roadmap/modules/${slug}`}
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {t('retry')}
                        </Link>
                    }
                />
            </PlatformPageShell>
        );
    }

    const { module } = result;
    const signedIn = !!session;
    const { title, summary } = localizePath(module, locale);
    const page = getServerLocaleDirection(locale);
    const percent = progressPercent(module.progress);

    return (
        <PlatformPageShell>
            {backLink}
            <PlatformPageHeader
                eyebrow={t('module.eyebrow', {
                    position: module.position,
                    from: module.weekFrom,
                    to: module.weekTo,
                })}
                icon={Route}
                title={title}
                titleDir={textDirection(title, page)}
                description={
                    summary ? <bdi dir={textDirection(summary, page)}>{summary}</bdi> : undefined
                }
                aside={
                    <div className="w-full space-y-3 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4 shadow-[5px_5px_0_var(--platform-line)] sm:w-80">
                        {signedIn ? (
                            <>
                                <p className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                                    <span>{t(`status.${module.status}`)}</span>
                                    <span className="tabular-nums">
                                        {t('stepsDone', {
                                            done: module.progress.done,
                                            total: module.progress.total,
                                        })}
                                    </span>
                                </p>
                                <div
                                    className="h-2 bg-[var(--platform-line)]"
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
                                {module.current && (
                                    <p className="text-sm font-semibold text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                                        {t('youAreHere')}
                                    </p>
                                )}
                                {!module.enrollment && (
                                    <Link
                                        href="/roadmap"
                                        className="inline-flex text-sm font-semibold text-[var(--platform-violet-strong)] underline underline-offset-4 dark:text-[var(--platform-violet)]"
                                    >
                                        {t('module.startPath')}
                                    </Link>
                                )}
                            </>
                        ) : (
                            <p className="text-sm text-[var(--platform-ink-muted)]">
                                {t('module.signInForProgress')}
                            </p>
                        )}
                    </div>
                }
            />

            {module.lessons.length > 0 && (
                <section aria-labelledby="module-lessons" className={sectionClassName}>
                    <h2 id="module-lessons" className={sectionHeaderClassName}>
                        <BookOpen
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('module.lessons')}
                    </h2>
                    <p className="max-w-none border-b border-[var(--platform-line)] px-5 py-3 text-sm text-[var(--platform-ink-muted)] sm:px-7">
                        {t('module.lessonsHint')}
                    </p>
                    <ol>
                        {module.lessons.map((lesson) => {
                            const name = localizedTitle(lesson, locale) ?? lesson.lessonId;
                            return (
                                <li key={lesson.id} className={rowClassName}>
                                    <DoneMark done={lesson.done} label={t('module.done')} />
                                    <span
                                        dir={textDirection(name, page)}
                                        className="min-w-0 text-pretty font-semibold text-[var(--platform-ink)]"
                                    >
                                        {name}
                                    </span>
                                    <a
                                        href={lesson.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={actionClassName}
                                    >
                                        {t('module.openLesson')}
                                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                        <span className="sr-only">{t('next.opensAcademy')}</span>
                                    </a>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            )}

            {module.problems.length > 0 && (
                <section aria-labelledby="module-problems" className={sectionClassName}>
                    <h2 id="module-problems" className={sectionHeaderClassName}>
                        <FlaskConical
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('module.problems')}
                    </h2>
                    <ol>
                        {module.problems.map((step) => {
                            const content = getProblemContent(step.problem, locale);
                            const name = localizedTitle(step, locale) ?? content.title;
                            const best = step.problem.lastAttemptedScore;
                            return (
                                <li key={step.id} className={rowClassName}>
                                    <DoneMark done={step.done} label={t('module.done')} />
                                    <div className="min-w-0">
                                        <p
                                            dir={textDirection(name, page)}
                                            className="text-pretty font-semibold text-[var(--platform-ink)]"
                                        >
                                            {name}
                                        </p>
                                        <p className="mt-1 text-sm text-[var(--platform-ink-muted)]">
                                            {tDifficulty(step.problem.difficulty.toLowerCase())}
                                            {' · '}
                                            {step.targetScore !== null
                                                ? t('module.target', { score: step.targetScore })
                                                : t('module.anyScore')}
                                            {signedIn && best !== null && (
                                                <>
                                                    {' · '}
                                                    {t('module.best', {
                                                        score: formatShortScore(best, locale),
                                                    })}
                                                </>
                                            )}
                                        </p>
                                    </div>
                                    <Link
                                        href={`/problems/${step.problem.id}`}
                                        className={actionClassName}
                                    >
                                        {t('module.openProblem')}
                                        <ArrowRight
                                            className="h-4 w-4 rtl:rotate-180"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            )}

            {module.checkpoint && (
                <section
                    id="checkpoint"
                    aria-labelledby="module-checkpoint"
                    className={cn(sectionClassName, 'scroll-mt-24')}
                >
                    <h2 id="module-checkpoint" className={sectionHeaderClassName}>
                        <Timer
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('module.checkpoint')}
                    </h2>
                    <p className="max-w-none border-b border-[var(--platform-line)] px-5 py-3 text-sm text-[var(--platform-ink-muted)] sm:px-7">
                        {module.checkpoint.rounds.length > 1
                            ? t('module.checkpointHintChoice')
                            : t('module.checkpointHint')}
                    </p>
                    <ol>
                        {module.checkpoint.rounds.map((round) => {
                            const hours = Math.floor(round.durationMinutes / 60);
                            const minutes = round.durationMinutes % 60;
                            const roundName =
                                locale === 'ro' ? round.name : round.nameEn?.trim() || round.name;
                            return (
                                <li key={round.competitionId} className={rowClassName}>
                                    <DoneMark done={round.done} label={t('module.done')} />
                                    <div className="min-w-0">
                                        <p
                                            dir={textDirection(roundName, page)}
                                            className="text-pretty font-semibold text-[var(--platform-ink)]"
                                        >
                                            {roundName}
                                        </p>
                                        <p className="mt-1 text-sm text-[var(--platform-ink-muted)]">
                                            {t('module.duration', { hours, minutes })}
                                        </p>
                                    </div>
                                    <Link
                                        href={`/competitions/${round.competitionId}`}
                                        className={actionClassName}
                                    >
                                        {t('module.simulate')}
                                        <ArrowRight
                                            className="h-4 w-4 rtl:rotate-180"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            )}

            {module.readings.length > 0 && (
                <section aria-labelledby="module-readings" className={sectionClassName}>
                    <h2 id="module-readings" className={sectionHeaderClassName}>
                        <Library
                            className="h-5 w-5 text-[var(--platform-violet)]"
                            aria-hidden="true"
                        />
                        {t('module.readings')}
                    </h2>
                    <ul>
                        {module.readings.map((reading) => {
                            const name =
                                localizedTitle(reading, locale) ??
                                reading.librarySlug ??
                                reading.url ??
                                '';
                            return (
                                <li
                                    key={reading.id}
                                    className="border-b border-[var(--platform-line)] px-5 py-3 last:border-b-0 sm:px-7"
                                >
                                    {reading.librarySlug ? (
                                        <Link
                                            href={`/roadmap/${reading.librarySlug}`}
                                            className="inline-flex min-h-9 items-center font-semibold text-[var(--platform-violet-strong)] underline-offset-4 hover:underline dark:text-[var(--platform-violet)]"
                                        >
                                            <bdi dir={textDirection(name, page)}>{name}</bdi>
                                        </Link>
                                    ) : (
                                        reading.url && (
                                            <a
                                                href={reading.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-9 items-center gap-1 font-semibold text-[var(--platform-violet-strong)] underline-offset-4 hover:underline dark:text-[var(--platform-violet)]"
                                            >
                                                <bdi dir={textDirection(name, page)}>{name}</bdi>
                                                <ExternalLink
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                            </a>
                                        )
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            <nav
                aria-label={t('module.navigation')}
                className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-between"
            >
                {module.previousSlug ? (
                    <Link
                        href={`/roadmap/modules/${module.previousSlug}`}
                        className={actionClassName}
                    >
                        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        {t('module.previous')}
                    </Link>
                ) : (
                    <span />
                )}
                {module.nextSlug && (
                    <Link href={`/roadmap/modules/${module.nextSlug}`} className={actionClassName}>
                        {t('module.next')}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                )}
            </nav>
        </PlatformPageShell>
    );
}
