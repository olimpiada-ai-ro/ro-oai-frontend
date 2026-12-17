import { InlineUserName } from '@/components/inline-user-name';
import type { Metadata } from 'next';
import { notFound, redirect, unstable_rethrow } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AlertTriangle, ArrowLeft, RotateCcw, School, ShieldAlert } from 'lucide-react';

import { ClassAssignmentsStudent } from '@/components/classes/class-assignments-student';
import {
    ClassAssignmentsTeacher,
    type AssignableSet,
} from '@/components/classes/class-assignments-teacher';
import { ClassJoinLinkPanel } from '@/components/classes/class-join-link-panel';
import { ClassLeaderboard } from '@/components/classes/class-leaderboard';
import { ClassLeaveButton } from '@/components/classes/class-leave-button';
import { ClassSettings } from '@/components/classes/class-settings';
import { ClassStudentsTable } from '@/components/classes/class-students-table';
import { platformSecondaryButton } from '@/components/platform-control-styles';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformPageShell,
    PlatformSectionHeading,
} from '@/components/platform-page-shell';
import { Link } from '@/i18n/routing';
import { getSession } from '@/lib/auth';
import { ClassesError, fetchClass, type ClassDetail } from '@/lib/classes';
import { getServerLocaleDirection } from '@/lib/i18n-server';
import { fetchProblemSets, localizeProblemSet } from '@/lib/problem-sets';
import { formatSeason } from '@/lib/season-leaderboard';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'classes' });
    return {
        title: `${t('eyebrow')} - MLCompete`,
        robots: { index: false, follow: false },
    };
}

type Loaded =
    | { kind: 'found'; detail: ClassDetail }
    | { kind: 'not-found' }
    | { kind: 'not-approved' }
    | { kind: 'error' };

async function loadClass(id: number): Promise<Loaded> {
    try {
        return { kind: 'found', detail: await fetchClass(id) };
    } catch (error) {
        unstable_rethrow(error);
        if (error instanceof ClassesError) {
            if (error.status === 404) return { kind: 'not-found' };
            if (error.status === 403) return { kind: 'not-approved' };
        }
        console.error('[Classes] Failed to load a class:', error);
        return { kind: 'error' };
    }
}

/**
 * A class (task T-16). Its teacher gets the dashboard: the join link, assignments, one
 * row per student and a CSV export. A student gets their assignments with their own
 * progress. Both see the class leaderboard.
 */
async function ClassPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
    const { locale: localeParam, id: idParam } = await params;
    const locale = localeParam as Locale;
    setRequestLocale(locale);
    if (!/^\d{1,15}$/.test(idParam)) notFound();
    const id = Number(idParam);

    const session = await getSession();
    if (!session) {
        redirect(`/${locale}/login?callbackUrl=${encodeURIComponent(`/${locale}/classes/${id}`)}`);
    }

    const [t, tCommon, loaded] = await Promise.all([
        getTranslations('classes'),
        getTranslations('common'),
        loadClass(id),
    ]);
    if (loaded.kind === 'not-found') notFound();

    const back = (
        <Link href="/classes" className={platformSecondaryButton}>
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            {t('backToClasses')}
        </Link>
    );

    if (loaded.kind !== 'found') {
        const withdrawn = loaded.kind === 'not-approved';
        return (
            <PlatformPageShell>
                <PlatformPageHeader eyebrow={t('eyebrow')} icon={School} title={t('title')} />
                <PlatformEmptyState
                    className="mt-10"
                    icon={withdrawn ? ShieldAlert : AlertTriangle}
                    title={withdrawn ? t('notApproved.title') : t('errorLoadingClass')}
                    description={withdrawn ? t('notApproved.description') : undefined}
                    action={
                        withdrawn ? (
                            back
                        ) : (
                            <Link href={`/classes/${id}`} className={platformSecondaryButton}>
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                {tCommon('retry')}
                            </Link>
                        )
                    }
                />
            </PlatformPageShell>
        );
    }

    const { detail } = loaded;
    const { summary } = detail;
    const teaching = summary.role === 'TEACHER';
    const season = formatSeason(detail.season);
    const page = getServerLocaleDirection(locale);

    const header = (
        <PlatformPageHeader
            eyebrow={
                teaching ? (
                    t('detail.teacherEyebrow')
                ) : (
                    <InlineUserName
                        name={summary.teacherName}
                        identityPresentation={summary.teacherIdentityPresentation}
                        formatName={(name) => t('card.teacher', { name })}
                    />
                )
            }
            icon={School}
            title={summary.name}
            titleDir={textDirection(summary.name, page)}
            description={
                summary.description ? (
                    <bdi dir={textDirection(summary.description, page)}>{summary.description}</bdi>
                ) : undefined
            }
            aside={back}
        />
    );

    const leaderboard = (
        <section aria-labelledby="class-leaderboard-heading" className="mt-12">
            <PlatformSectionHeading
                titleId="class-leaderboard-heading"
                title={t('leaderboard.title')}
                description={t('leaderboard.description', { season })}
            />
            <div className="mt-6 max-w-3xl">
                <ClassLeaderboard rows={detail.leaderboard} season={season} locale={locale} />
            </div>
        </section>
    );

    if (!teaching) {
        return (
            <PlatformPageShell>
                {header}
                <section aria-labelledby="class-assignments-heading" className="mt-10">
                    <PlatformSectionHeading
                        titleId="class-assignments-heading"
                        title={t('assignments.title')}
                        description={t('assignments.studentDescription')}
                    />
                    <div className="mt-6 max-w-3xl">
                        <ClassAssignmentsStudent assignments={detail.assignments} locale={locale} />
                    </div>
                </section>
                {leaderboard}
                <section
                    aria-labelledby="class-privacy-heading"
                    className="mt-12 max-w-3xl border-s-4 border-[var(--platform-citron)] ps-5"
                >
                    <h2
                        id="class-privacy-heading"
                        className="text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
                    >
                        {t('privacy.title')}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        <InlineUserName
                            name={summary.teacherName}
                            identityPresentation={summary.teacherIdentityPresentation}
                            formatName={(teacher) => t('privacy.student', { teacher })}
                        />
                    </p>
                    <div className="mt-4">
                        <ClassLeaveButton classId={summary.id} className={summary.name} />
                    </div>
                </section>
            </PlatformPageShell>
        );
    }

    const students = detail.students ?? [];
    const sets = (await fetchProblemSets(locale)) ?? [];
    const assignable: AssignableSet[] = sets.map((set) => ({
        id: set.id,
        title: localizeProblemSet(set, locale).title,
        problemCount: set.progress.total,
    }));

    return (
        <PlatformPageShell>
            {header}

            <section aria-labelledby="class-students-heading" className="mt-10">
                <PlatformSectionHeading
                    titleId="class-students-heading"
                    title={t('students.title', { count: students.length })}
                    description={t('students.description')}
                />
                <div className="mt-6">
                    <ClassStudentsTable
                        classId={summary.id}
                        students={students}
                        assignments={detail.assignments}
                    />
                </div>
            </section>

            <section aria-labelledby="class-join-link-heading" className="mt-12 max-w-3xl">
                <PlatformSectionHeading
                    titleId="class-join-link-heading"
                    title={t('joinLink.title')}
                    description={t('joinLink.description')}
                />
                <div className="mt-6">
                    <ClassJoinLinkPanel
                        classId={summary.id}
                        initialActive={detail.joinLinkActive === true}
                    />
                </div>
            </section>

            <section aria-labelledby="class-assignments-heading" className="mt-12 max-w-4xl">
                <PlatformSectionHeading
                    titleId="class-assignments-heading"
                    title={t('assignments.title')}
                    description={t('assignments.teacherDescription')}
                />
                <div className="mt-6">
                    <ClassAssignmentsTeacher
                        classId={summary.id}
                        assignments={detail.assignments}
                        students={students}
                        sets={assignable}
                    />
                </div>
            </section>

            {leaderboard}

            <section aria-labelledby="class-settings-heading" className="mt-12">
                <PlatformSectionHeading
                    titleId="class-settings-heading"
                    title={t('settings.title')}
                />
                <div className="mt-6">
                    <ClassSettings
                        classId={summary.id}
                        initialName={summary.name}
                        initialDescription={summary.description}
                    />
                </div>
            </section>
        </PlatformPageShell>
    );
}

export default withMessages(['classes'], ClassPage);
