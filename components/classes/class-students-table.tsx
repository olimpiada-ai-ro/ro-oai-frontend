'use client';

import { InlineUserName } from '@/components/inline-user-name';
import { useState, useTransition } from 'react';
import { Download, Loader2, UserMinus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { platformErrorText, platformSecondaryButton } from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { Link, useRouter } from '@/i18n/routing';
import {
    downloadClassCsv,
    formatPoints,
    formatRomanianDate,
    removeClassMember,
    studentName,
    type ClassAssignment,
    type ClassStudent,
} from '@/lib/classes';
import { getProfileUrl } from '@/lib/profile-utils';

/**
 * The teacher's dashboard (task T-16): one row per student with their activity, the
 * public problems they solved, their place on the ONIA Path and their assignments.
 */
export function ClassStudentsTable({
    classId,
    students,
    assignments,
}: {
    classId: number;
    students: ClassStudent[];
    assignments: ClassAssignment[];
}) {
    const t = useTranslations('classes.students');
    const tCommon = useTranslations('common');
    const locale = useLocale();
    const router = useRouter();
    const [, startTransition] = useTransition();
    const [downloading, setDownloading] = useState(false);
    const [downloadFailed, setDownloadFailed] = useState(false);
    const [removing, setRemoving] = useState<ClassStudent | null>(null);
    const [removeBusy, setRemoveBusy] = useState(false);
    const [removeError, setRemoveError] = useState<string | null>(null);

    const download = async () => {
        setDownloading(true);
        setDownloadFailed(false);
        try {
            await downloadClassCsv(classId);
        } catch (caught) {
            console.error('[Classes] Downloading the CSV failed:', caught);
            setDownloadFailed(true);
        } finally {
            setDownloading(false);
        }
    };

    const remove = async () => {
        if (!removing) return;
        setRemoveBusy(true);
        setRemoveError(null);
        try {
            await removeClassMember(classId, removing.userId);
            setRemoving(null);
            startTransition(() => router.refresh());
        } catch (caught) {
            console.error('[Classes] Removing a student failed:', caught);
            setRemoveError(t('removeError'));
        } finally {
            setRemoveBusy(false);
        }
    };

    if (students.length === 0) {
        return <p className="text-sm text-[var(--platform-ink-muted)]">{t('empty')}</p>;
    }

    const finishedAssignments = (student: ClassStudent) =>
        assignments.filter((assignment) => {
            const progress = student.assignments.find(
                (entry) => entry.assignmentId === assignment.id,
            );
            return (
                assignment.problemCount > 0 && (progress?.solved ?? 0) >= assignment.problemCount
            );
        }).length;

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                    {t('scope')}
                </p>
                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                    <button
                        type="button"
                        onClick={download}
                        disabled={downloading}
                        className={platformSecondaryButton}
                    >
                        {downloading ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Download className="h-4 w-4" aria-hidden="true" />
                        )}
                        {t('downloadCsv')}
                    </button>
                    {downloadFailed && (
                        <p role="alert" className={platformErrorText}>
                            {t('downloadError')}
                        </p>
                    )}
                </div>
            </div>

            <div
                className="overflow-x-auto border border-[var(--platform-line-strong)] bg-[var(--platform-paper)]"
                tabIndex={0}
                role="region"
                aria-label={t('caption')}
            >
                <table className="w-full min-w-[60rem] border-collapse text-sm">
                    <caption className="sr-only">{t('caption')}</caption>
                    <thead>
                        <tr className="border-b border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] text-left text-xs font-bold uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                            <th scope="col" className="px-4 py-3">
                                {t('student')}
                            </th>
                            <th scope="col" className="px-4 py-3">
                                {t('lastActivity')}
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                                {t('submissions')}
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                                {t('solved')}
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                                {t('seasonPoints')}
                            </th>
                            <th scope="col" className="px-4 py-3">
                                {t('path')}
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                                {t('assignments')}
                            </th>
                            <th scope="col" className="px-4 py-3">
                                <span className="sr-only">{t('actions')}</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {students.map((student) => {
                            const name = studentName(student);
                            return (
                                <tr
                                    key={student.userId}
                                    className="border-b border-[var(--platform-line)] align-top last:border-b-0"
                                >
                                    <th scope="row" className="px-4 py-3 text-left">
                                        <span
                                            dir="auto"
                                            className="block font-semibold text-[var(--platform-ink)]"
                                        >
                                            {name}
                                        </span>
                                        <Link
                                            href={getProfileUrl(student.userId, student.username)}
                                            className="text-xs font-normal text-[var(--platform-ink-muted-strong)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                                        >
                                            <bdi>
                                                <InlineUserName
                                                    name={`@${student.username}`}
                                                    identityPresentation={
                                                        student.identityPresentation
                                                    }
                                                />
                                            </bdi>
                                        </Link>
                                    </th>
                                    <td className="px-4 py-3 text-[var(--platform-ink-muted-strong)]">
                                        {student.lastActivityAt ? (
                                            <time
                                                dateTime={student.lastActivityAt}
                                                className="whitespace-nowrap"
                                            >
                                                {formatRomanianDate(student.lastActivityAt, locale)}
                                            </time>
                                        ) : (
                                            t('never')
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-[var(--platform-ink-muted-strong)]">
                                        {t('submissionsValue', {
                                            week: student.submissionsLast7Days,
                                            month: student.submissionsLast30Days,
                                        })}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-[var(--platform-ink)]">
                                        {t('solvedValue', {
                                            solved: student.problemsSolved,
                                            attempted: student.problemsAttempted,
                                        })}
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-[var(--platform-ink)]">
                                        {formatPoints(student.seasonScore, locale)}
                                    </td>
                                    <td className="px-4 py-3 text-[var(--platform-ink-muted-strong)]">
                                        {student.path.started
                                            ? t('pathValue', {
                                                  week: student.path.currentWeek ?? 1,
                                                  total: student.path.totalWeeks,
                                                  done: student.path.stepsDone,
                                                  steps: student.path.stepsTotal,
                                              })
                                            : student.path.stepsDone > 0
                                              ? t('pathNotStartedSteps', {
                                                    done: student.path.stepsDone,
                                                    steps: student.path.stepsTotal,
                                                })
                                              : t('pathNotStarted')}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-[var(--platform-ink-muted-strong)]">
                                        {assignments.length === 0
                                            ? '–'
                                            : t('assignmentsValue', {
                                                  finished: finishedAssignments(student),
                                                  total: assignments.length,
                                              })}
                                    </td>
                                    <td className="px-2 py-2 text-right">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRemoveError(null);
                                                setRemoving(student);
                                            }}
                                            aria-label={t('removeLabel', { name })}
                                            title={t('removeLabel', { name })}
                                            className="inline-flex h-11 w-11 items-center justify-center text-[var(--platform-ink-muted-strong)] hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:hover:text-red-300"
                                        >
                                            <UserMinus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <PlatformConfirmDialog
                open={removing !== null}
                onOpenChange={(open) => !open && setRemoving(null)}
                title={t('removeTitle', { name: removing ? studentName(removing) : '' })}
                description={t('removeDescription')}
                confirmLabel={t('removeConfirm')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void remove()}
                pending={removeBusy}
                error={removeError}
                destructive
            />
        </div>
    );
}
