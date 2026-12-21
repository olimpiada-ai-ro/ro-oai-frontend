import { getServerSession } from 'next-auth/next';
import { getTranslations } from 'next-intl/server';
import { AlertTriangle, GraduationCap, LogIn, RotateCcw, Route } from 'lucide-react';

import { fetchApi } from '@/lib/api';
import { authOptions } from '@/lib/auth';
import { generatePathMetadata } from '@/lib/seo/page-metadata';
import { getServerLocale, getServerLocaleDirection } from '@/lib/i18n-server';
import { fetchPath, localizePath, startOptions } from '@/lib/onia-path';
import { isolated } from '@/lib/text-direction';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { PathLibrary, type LibraryEntry } from '@/components/path/path-library';
import { PathModuleCard } from '@/components/path/path-module-card';
import { PathNextStepLink } from '@/components/path/path-next-step';
import { PathStartForm } from '@/components/path/path-start-form';
import { Link } from '@/i18n/routing';

export async function generateMetadata() {
    const locale = await getServerLocale();
    return generatePathMetadata(locale);
}

async function fetchLibrary(): Promise<LibraryEntry[]> {
    try {
        const res = await fetchApi(`${process.env.NEXT_PUBLIC_API_BASE_URL}/roadmap/tree`);
        return res.ok ? ((await res.json()) as LibraryEntry[]) : [];
    } catch (error) {
        console.error('[Path] Failed to load the library:', error);
        return [];
    }
}

/**
 * The interactive ONIA Path (task T-10). It replaces the static learning plan: modules of
 * Academy lessons, platform problems and a checkpoint simulation, in relative weeks, with
 * "continue where you left off". The former plan's documents stay below as a library.
 */
export default async function PathPage() {
    const t = await getTranslations('path');
    const locale = await getServerLocale();
    const [session, path, library, tNavigation] = await Promise.all([
        getServerSession(authOptions),
        fetchPath(),
        fetchLibrary(),
        getTranslations('navigation'),
    ]);

    const header = (
        <PlatformPageHeader
            eyebrow={t('eyebrow')}
            icon={Route}
            title={t('title')}
            description={t('description')}
            aside={
                <Link
                    href="/theory"
                    className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] px-4 py-2 text-sm font-semibold text-[var(--platform-ink)] hover:bg-[var(--platform-paper-strong)]"
                >
                    <GraduationCap className="size-4 shrink-0" aria-hidden="true" />
                    {tNavigation('theory')}
                </Link>
            }
        />
    );

    if (!path) {
        return (
            <PlatformPageShell>
                {header}
                <PlatformEmptyState
                    className="mt-10"
                    icon={AlertTriangle}
                    title={t('errorLoading')}
                    action={
                        <Link
                            href="/roadmap"
                            className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                        >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {t('retry')}
                        </Link>
                    }
                />
                <PathLibrary entries={library} locale={locale} />
            </PlatformPageShell>
        );
    }

    const signedIn = !!session;
    const direction = getServerLocaleDirection(locale);
    const options = startOptions(path.modules).map((option) => ({
        week: option.week,
        label: t('startOption', {
            week: option.week,
            position: option.position,
            title: isolated(
                localizePath({ ...option, summary: null, summaryEn: null }, locale).title,
                direction,
            ),
        }),
    }));
    const formLabels = {
        choose: t('start.choose'),
        submit: path.enrollment ? t('start.move') : t('start.submit'),
        error: t('start.error'),
    };
    const scheduled = path.modules.find((module) => module.scheduled) ?? null;
    const finished =
        path.enrollment !== null &&
        path.next === null &&
        path.modules.length > 0 &&
        path.modules.every(
            (module) => module.status === 'DONE' || module.weekTo < path.enrollment!.startWeek,
        );

    return (
        <PlatformPageShell>
            {header}

            {path.modules.length > 0 && (
                <section
                    aria-labelledby="path-you-heading"
                    className="mt-8 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-5 shadow-[5px_5px_0_var(--platform-line)] sm:p-7"
                >
                    {!signedIn ? (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2
                                    id="path-you-heading"
                                    className="text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                                >
                                    {t('signedOut.title')}
                                </h2>
                                <p className="mt-1 max-w-[65ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                    {t('signedOut.description')}
                                </p>
                            </div>
                            <Link
                                href={`/login?callbackUrl=${encodeURIComponent(`/${locale}/roadmap`)}`}
                                rel="nofollow"
                                className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
                            >
                                <LogIn className="h-4 w-4" aria-hidden="true" />
                                {t('signedOut.signIn')}
                            </Link>
                        </div>
                    ) : path.enrollment ? (
                        <div className="space-y-5">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet)]">
                                    {t('week', {
                                        week: path.enrollment.currentWeek,
                                        total: path.totalWeeks,
                                    })}
                                </p>
                                <h2
                                    id="path-you-heading"
                                    className="mt-1 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                                >
                                    {finished ? t('finished') : t('continue')}
                                </h2>
                                {scheduled && (
                                    <p className="mt-1 text-sm text-[var(--platform-ink-muted-strong)]">
                                        {t('scheduled', {
                                            position: scheduled.position,
                                            title: isolated(
                                                localizePath(scheduled, locale).title,
                                                direction,
                                            ),
                                        })}
                                    </p>
                                )}
                            </div>
                            {path.next && <PathNextStepLink step={path.next} locale={locale} />}
                            <details className="border-t border-[var(--platform-line)] pt-4">
                                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                                    {t('start.change')}
                                </summary>
                                <div className="mt-3">
                                    <p className="mb-3 text-sm text-[var(--platform-ink-muted)]">
                                        {t('start.changeHint')}
                                    </p>
                                    <PathStartForm
                                        options={options}
                                        defaultWeek={path.enrollment.startWeek}
                                        labels={formLabels}
                                    />
                                </div>
                            </details>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div>
                                <h2
                                    id="path-you-heading"
                                    className="text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                                >
                                    {t('start.title')}
                                </h2>
                                <p className="mt-1 max-w-[65ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                    {t('start.description')}
                                </p>
                            </div>
                            <PathStartForm
                                options={options}
                                defaultWeek={options[0]?.week ?? 1}
                                labels={formLabels}
                            />
                        </div>
                    )}
                </section>
            )}

            <section aria-labelledby="path-modules-heading" className="mt-12">
                <h2
                    id="path-modules-heading"
                    className="text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
                >
                    {t('modulesTitle')}
                </h2>
                <p className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted)]">
                    {t('modulesDescription', { total: path.totalWeeks })}
                </p>
                {path.modules.length === 0 ? (
                    <PlatformEmptyState className="mt-6" icon={Route} title={t('noModules')} />
                ) : (
                    <ol className="mt-6 space-y-4">
                        {path.modules.map((module) => (
                            <PathModuleCard
                                key={module.slug}
                                module={module}
                                locale={locale}
                                signedIn={signedIn}
                            />
                        ))}
                    </ol>
                )}
            </section>

            <PathLibrary entries={library} locale={locale} />
        </PlatformPageShell>
    );
}
