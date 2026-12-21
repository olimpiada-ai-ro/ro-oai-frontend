import type { Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AlertTriangle, GraduationCap, Hourglass, Lock, LogIn, RotateCcw } from 'lucide-react';

import {
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
} from '@/components/platform-page-shell';
import { TheoryHome } from '@/components/theory/theory-home';
import { Link } from '@/i18n/routing';
import { getSession } from '@/lib/auth';
import { getServerLocale } from '@/lib/i18n-server';
import { generateTheoryMetadata } from '@/lib/seo/page-metadata';
import { IOAI_SYLLABUS_URL } from '@/lib/sister-sites';
import {
    fetchTheoryOverview,
    THEORY_SECTIONS,
    TheoryError,
    type TheoryOverview,
} from '@/lib/theory';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getServerLocale();
    return generateTheoryMetadata(locale);
}

type Loaded = { kind: 'found'; overview: TheoryOverview } | { kind: 'closed' } | { kind: 'error' };

async function loadOverview(): Promise<Loaded> {
    try {
        return { kind: 'found', overview: await fetchTheoryOverview() };
    } catch (error) {
        unstable_rethrow(error);
        if (error instanceof TheoryError && error.status === 403) return { kind: 'closed' };
        console.error('[Theory] Failed to load the trainer:', error);
        return { kind: 'error' };
    }
}

/**
 * The theory trainer (task T-17): short questions on the subtopics the IOAI syllabus
 * asks for in theory. Visitors read what it is; signed-in students practise.
 */
async function TheoryPage() {
    const [t, tCommon, locale, session] = await Promise.all([
        getTranslations('theory'),
        getTranslations('common'),
        getServerLocale(),
        getSession(),
    ]);

    const header = (
        <PlatformPageHeader
            eyebrow={t('eyebrow')}
            icon={GraduationCap}
            title={t('title')}
            description={t('description')}
        />
    );

    if (!session) {
        return (
            <PlatformPageShell>
                {header}
                <section
                    aria-labelledby="theory-signed-out-heading"
                    className="mt-8 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-5 shadow-[5px_5px_0_var(--platform-line)] sm:p-7"
                >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2
                                id="theory-signed-out-heading"
                                className="text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                            >
                                {t('signedOut.title')}
                            </h2>
                            <p className="mt-1 max-w-[65ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                {t('signedOut.description')}
                            </p>
                        </div>
                        <Link
                            href={`/login?callbackUrl=${encodeURIComponent(`/${locale}/theory`)}`}
                            rel="nofollow"
                            className={`${platformPrimaryButton} shrink-0`}
                        >
                            <LogIn className="h-4 w-4" aria-hidden="true" />
                            {t('signedOut.signIn')}
                        </Link>
                    </div>
                </section>

                <section aria-labelledby="theory-how-heading" className="mt-12 max-w-4xl">
                    <h2
                        id="theory-how-heading"
                        className="text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
                    >
                        {t('how.title')}
                    </h2>
                    <dl className="mt-5 grid gap-5 sm:grid-cols-3">
                        {(['daily', 'review', 'simulation'] as const).map((key) => (
                            <div
                                key={key}
                                className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4"
                            >
                                <dt className="text-base font-bold text-[var(--platform-ink)]">
                                    {t(`how.${key}.title`)}
                                </dt>
                                <dd className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                    {t(`how.${key}.description`)}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section aria-labelledby="theory-syllabus-heading" className="mt-12 max-w-4xl">
                    <h2
                        id="theory-syllabus-heading"
                        className="text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
                    >
                        {t('topicsTitle')}
                    </h2>
                    <p className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        {t('syllabusIntro')}{' '}
                        <a
                            href={IOAI_SYLLABUS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[var(--platform-violet-strong)] underline underline-offset-4 dark:text-[var(--platform-violet)]"
                        >
                            {t('syllabus')}
                            <span className="sr-only"> {t('opensInNewTab')}</span>
                        </a>
                    </p>
                    <ul className="mt-4 flex flex-wrap gap-2">
                        {THEORY_SECTIONS.map((section) => (
                            <li
                                key={section}
                                className="border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-1.5 text-sm font-semibold text-[var(--platform-ink)]"
                            >
                                {t(`sections.${section}`)}
                            </li>
                        ))}
                    </ul>
                </section>
            </PlatformPageShell>
        );
    }

    const loaded = await loadOverview();

    if (loaded.kind !== 'found') {
        const closed = loaded.kind === 'closed';
        return (
            <PlatformPageShell>
                {header}
                <PlatformEmptyState
                    className="mt-10"
                    icon={closed ? Lock : AlertTriangle}
                    title={closed ? t('errors.closed') : t('errors.load')}
                    action={
                        closed ? undefined : (
                            <Link href="/theory" className={platformSecondaryButton}>
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                {tCommon('retry')}
                            </Link>
                        )
                    }
                />
            </PlatformPageShell>
        );
    }

    const { overview } = loaded;

    return (
        <PlatformPageShell>
            {header}
            {overview.available ? (
                <TheoryHome overview={overview} />
            ) : (
                <PlatformEmptyState
                    className="mt-10"
                    icon={Hourglass}
                    title={t('soon.title')}
                    description={t('soon.description')}
                />
            )}
        </PlatformPageShell>
    );
}

export default withMessages(['theory'], TheoryPage);
