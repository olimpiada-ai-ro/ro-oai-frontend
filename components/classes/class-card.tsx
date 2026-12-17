import { InlineUserName } from '@/components/inline-user-name';
import { ArrowRight, ClipboardList, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import type { ClassSummary } from '@/lib/classes';
import { getLocaleDirection } from '@/lib/i18n-config';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';

/** A class in the "my classes" lists (task T-16), for its teacher or one of its students. */
export async function ClassCard({ summary, locale }: { summary: ClassSummary; locale: Locale }) {
    const t = await getTranslations('classes');
    const page = getLocaleDirection(locale);
    const teaching = summary.role === 'TEACHER';

    return (
        <Link
            href={`/classes/${summary.id}`}
            className="group flex h-full flex-col border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-5 shadow-[5px_5px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2"
        >
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                {teaching ? (
                    t('card.teaching')
                ) : (
                    <InlineUserName
                        name={summary.teacherName}
                        identityPresentation={summary.teacherIdentityPresentation}
                        formatName={(name) => t('card.teacher', { name })}
                    />
                )}
            </p>
            <h3
                dir={textDirection(summary.name, page)}
                className="mt-2 text-lg font-bold tracking-[-0.02em] text-[var(--platform-ink)]"
            >
                {summary.name}
            </h3>
            {summary.description && (
                <p
                    dir={textDirection(summary.description, page)}
                    className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--platform-ink-muted-strong)]"
                >
                    {summary.description}
                </p>
            )}
            <dl className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5 text-sm text-[var(--platform-ink-muted-strong)]">
                <div className="flex items-center gap-1.5">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <dt className="sr-only">{t('card.studentsLabel')}</dt>
                    <dd>{t('card.students', { count: summary.memberCount })}</dd>
                </div>
                <div className="flex items-center gap-1.5">
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                    <dt className="sr-only">{t('card.assignmentsLabel')}</dt>
                    <dd>{t('card.openAssignments', { count: summary.openAssignments })}</dd>
                </div>
            </dl>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                {teaching ? t('card.openDashboard') : t('card.open')}
                <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    aria-hidden="true"
                />
            </span>
        </Link>
    );
}
