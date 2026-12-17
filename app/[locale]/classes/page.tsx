import type { Metadata } from 'next';
import { redirect, unstable_rethrow } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AlertTriangle, RotateCcw, School, Users } from 'lucide-react';

import { ClassCard } from '@/components/classes/class-card';
import { ClassCreateForm } from '@/components/classes/class-create-form';
import { platformPanel, platformSecondaryButton } from '@/components/platform-control-styles';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
    PlatformSectionHeading,
} from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import { getSession } from '@/lib/auth';
import { fetchMyClasses, type MyClasses } from '@/lib/classes';
import { ONIA_CONTACT_EMAIL } from '@/lib/sister-sites';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'classes' });
    return {
        title: `${t('title')} - MLCompete`,
        robots: { index: false, follow: false },
    };
}

async function loadClasses(): Promise<MyClasses | null> {
    try {
        return await fetchMyClasses();
    } catch (error) {
        unstable_rethrow(error);
        console.error('[Classes] Failed to load the classes:', error);
        return null;
    }
}

/**
 * The signed-in account's classes (task T-16): the ones it teaches, when an administrator
 * approved it as a teacher, and the ones it joined as a student.
 */
async function ClassesPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale: localeParam } = await params;
    const locale = localeParam as Locale;
    setRequestLocale(locale);
    const session = await getSession();
    if (!session) {
        redirect(`/${locale}/login?callbackUrl=${encodeURIComponent(`/${locale}/classes`)}`);
    }
    const [t, tCommon, mine] = await Promise.all([
        getTranslations('classes'),
        getTranslations('common'),
        loadClasses(),
    ]);

    const header = (
        <PlatformPageHeader
            eyebrow={t('eyebrow')}
            icon={School}
            title={t('title')}
            description={t('description')}
        />
    );

    if (!mine) {
        return (
            <PlatformPageShell>
                {header}
                <PlatformEmptyState
                    className="mt-10"
                    icon={AlertTriangle}
                    title={t('errorLoading')}
                    action={
                        <Link href="/classes" className={platformSecondaryButton}>
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            {tCommon('retry')}
                        </Link>
                    }
                />
            </PlatformPageShell>
        );
    }

    const showTeaching = mine.canCreate || mine.teaching.length > 0;

    return (
        <PlatformPageShell>
            {header}

            {showTeaching && (
                <section aria-labelledby="classes-teaching-heading" className="mt-10">
                    <PlatformSectionHeading
                        titleId="classes-teaching-heading"
                        title={t('teaching.title')}
                        description={
                            mine.canCreate ? t('teaching.description') : t('teaching.withdrawn')
                        }
                    />
                    {mine.teaching.length > 0 && (
                        <ul className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                            {mine.teaching.map((summary) => (
                                <li key={summary.id}>
                                    <ClassCard summary={summary} locale={locale} />
                                </li>
                            ))}
                        </ul>
                    )}
                    {mine.canCreate && (
                        <div className={`${platformPanel} mt-6 max-w-2xl p-5 sm:p-6`}>
                            <h3 className="text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]">
                                {t('create.title')}
                            </h3>
                            <p className="mb-4 mt-1 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                                {t('create.hint')}
                            </p>
                            <ClassCreateForm />
                        </div>
                    )}
                </section>
            )}

            <section aria-labelledby="classes-learning-heading" className="mt-12">
                <PlatformSectionHeading
                    titleId="classes-learning-heading"
                    title={t('learning.title')}
                    description={t('learning.description')}
                />
                {mine.learning.length === 0 ? (
                    <PlatformEmptyState
                        className="mt-6"
                        icon={Users}
                        title={t('learning.empty')}
                        description={t('learning.emptyHint')}
                    />
                ) : (
                    <ul className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {mine.learning.map((summary) => (
                            <li key={summary.id}>
                                <ClassCard summary={summary} locale={locale} />
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {!mine.canCreate && (
                <section
                    aria-labelledby="classes-become-teacher-heading"
                    className="mt-12 max-w-3xl border-s-4 border-[var(--platform-citron)] ps-5"
                >
                    <h2
                        id="classes-become-teacher-heading"
                        className="text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        {t('becomeTeacher.title')}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        {t('becomeTeacher.description')}{' '}
                        <a
                            href={`mailto:${ONIA_CONTACT_EMAIL}`}
                            className="font-bold text-[var(--platform-violet-strong)] underline underline-offset-4 dark:text-[var(--platform-violet)]"
                        >
                            {ONIA_CONTACT_EMAIL}
                        </a>
                    </p>
                </section>
            )}
        </PlatformPageShell>
    );
}

export default withMessages(['classes'], ClassesPage);
