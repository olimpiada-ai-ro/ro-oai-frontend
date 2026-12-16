'use client';

import { InlineUserName } from '@/components/inline-user-name';
import { useDirection } from '@radix-ui/react-direction';
import { useId, useMemo, useState, useTransition } from 'react';
import { CalendarClock, Loader2, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    platformDangerButton,
    platformErrorText,
    platformField,
    platformFieldLabel,
    platformPrimaryButton,
} from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { Link, useRouter } from '@/i18n/routing';
import {
    addClassAssignment,
    assignmentCompletion,
    ClassesError,
    deleteClassAssignment,
    formatRomanianDateTime,
    romanianDay,
    romanianDayEnd,
    studentName,
    type ClassAssignment,
    type ClassStudent,
} from '@/lib/classes';
import { isolated, textDirection } from '@/lib/text-direction';

export type AssignableSet = { id: number; title: string; problemCount: number };

const NOTE_MAX = 500;

/**
 * A class's assignments as its teacher sees them (task T-16): problem sets with a due
 * day, how many students finished each, and who.
 */
export function ClassAssignmentsTeacher({
    classId,
    assignments,
    students,
    sets,
}: {
    classId: number;
    assignments: ClassAssignment[];
    students: ClassStudent[];
    sets: AssignableSet[];
}) {
    const t = useTranslations('classes.assignments');
    const tCommon = useTranslations('common');
    const locale = useLocale();
    const page = useDirection();
    const router = useRouter();
    const setId = useId();
    const dueId = useId();
    const noteId = useId();
    const [refreshing, startTransition] = useTransition();

    const available = useMemo(() => {
        const assigned = new Set(assignments.map((assignment) => assignment.problemSetId));
        return sets.filter((set) => !assigned.has(set.id));
    }, [assignments, sets]);

    const [chosenSet, setChosenSet] = useState<string>('');
    const [dueDay, setDueDay] = useState(() => romanianDay(new Date(), 7));
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [removing, setRemoving] = useState<ClassAssignment | null>(null);
    const [removeBusy, setRemoveBusy] = useState(false);
    const [removeError, setRemoveError] = useState<string | null>(null);

    const today = romanianDay(new Date());
    const lastDay = romanianDay(new Date(), 364);
    const busy = saving || refreshing;

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const dueAt = romanianDayEnd(dueDay);
        if (!chosenSet) {
            setError(t('chooseSet'));
            return;
        }
        if (!dueAt || Date.parse(dueAt) <= Date.now()) {
            setError(t('dueInFuture'));
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await addClassAssignment(classId, {
                problemSetId: Number(chosenSet),
                dueAt,
                note: note.trim(),
            });
            setChosenSet('');
            setNote('');
            startTransition(() => router.refresh());
        } catch (caught) {
            console.error('[Classes] Adding an assignment failed:', caught);
            const status = caught instanceof ClassesError ? caught.status : 0;
            setError(status === 409 ? t('conflict') : status === 400 ? t('invalid') : t('error'));
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!removing) return;
        setRemoveBusy(true);
        setRemoveError(null);
        try {
            await deleteClassAssignment(classId, removing.id);
            setRemoving(null);
            startTransition(() => router.refresh());
        } catch (caught) {
            console.error('[Classes] Removing an assignment failed:', caught);
            setRemoveError(t('removeError'));
        } finally {
            setRemoveBusy(false);
        }
    };

    return (
        <div className="space-y-6">
            {assignments.length === 0 ? (
                <p className="text-sm text-[var(--platform-ink-muted)]">{t('emptyTeacher')}</p>
            ) : (
                <ul className="space-y-4">
                    {assignments.map((assignment) => {
                        const completion = assignmentCompletion(assignment, students);
                        const title = (locale === 'en' && assignment.titleEn) || assignment.title;
                        const overdue = Date.parse(assignment.dueAt) < Date.now();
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
                                            <Link
                                                href={`/problem-sets/${assignment.slug}`}
                                                className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                                            >
                                                {title}
                                            </Link>
                                        </h3>
                                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--platform-ink-muted-strong)]">
                                            <CalendarClock className="h-4 w-4" aria-hidden="true" />
                                            <span>
                                                {overdue ? t('dueWas') : t('due')}{' '}
                                                <time dateTime={assignment.dueAt}>
                                                    {formatRomanianDateTime(
                                                        assignment.dueAt,
                                                        locale,
                                                    )}
                                                </time>
                                            </span>
                                            <span aria-hidden="true">·</span>
                                            <span>
                                                {t('problems', { count: assignment.problemCount })}
                                            </span>
                                        </p>
                                        {assignment.note && (
                                            <p
                                                dir={textDirection(assignment.note, page)}
                                                className="mt-2 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink)]"
                                            >
                                                {assignment.note}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRemoveError(null);
                                            setRemoving(assignment);
                                        }}
                                        className={`${platformDangerButton} shrink-0`}
                                    >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        {t('remove')}
                                    </button>
                                </div>
                                <p className="mt-3 text-sm font-semibold text-[var(--platform-ink)]">
                                    {t('completion', {
                                        finished: completion.finished,
                                        total: students.length,
                                        onTime: completion.onTime,
                                    })}
                                </p>
                                {students.length > 0 && (
                                    <details className="mt-2">
                                        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                                            {t('perStudent')}
                                        </summary>
                                        <ul className="mt-1 divide-y divide-[var(--platform-line)] border-t border-[var(--platform-line)]">
                                            {students.map((student) => {
                                                const progress = student.assignments.find(
                                                    (entry) => entry.assignmentId === assignment.id,
                                                );
                                                const solved = progress?.solved ?? 0;
                                                const onTime = progress?.solvedOnTime ?? 0;
                                                return (
                                                    <li
                                                        key={student.userId}
                                                        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm"
                                                    >
                                                        <span className="font-semibold text-[var(--platform-ink)]">
                                                            <bdi>
                                                                <InlineUserName
                                                                    name={studentName(student)}
                                                                    identityPresentation={
                                                                        student.identityPresentation
                                                                    }
                                                                />
                                                            </bdi>
                                                        </span>
                                                        <span className="tabular-nums text-[var(--platform-ink-muted-strong)]">
                                                            {t('studentProgress', {
                                                                solved,
                                                                total: assignment.problemCount,
                                                                onTime,
                                                            })}
                                                        </span>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </details>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            <form
                onSubmit={submit}
                noValidate
                className="grid gap-4 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-4 sm:p-5"
            >
                <h3 className="text-base font-bold text-[var(--platform-ink)]">{t('addTitle')}</h3>
                {available.length === 0 ? (
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {sets.length === 0 ? t('noSets') : t('allAssigned')}
                    </p>
                ) : (
                    <>
                        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                            <div className="grid gap-1.5">
                                <label htmlFor={setId} className={platformFieldLabel}>
                                    {t('set')}
                                </label>
                                <select
                                    id={setId}
                                    value={chosenSet}
                                    onChange={(event) => setChosenSet(event.target.value)}
                                    className={platformField}
                                >
                                    <option value="">{t('setPlaceholder')}</option>
                                    {available.map((set) => (
                                        <option key={set.id} value={set.id}>
                                            {t('setOption', {
                                                title: isolated(set.title, page),
                                                count: set.problemCount,
                                            })}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid gap-1.5">
                                <label htmlFor={dueId} className={platformFieldLabel}>
                                    {t('dueDay')}
                                </label>
                                <input
                                    id={dueId}
                                    type="date"
                                    value={dueDay}
                                    min={today}
                                    max={lastDay}
                                    onChange={(event) => setDueDay(event.target.value)}
                                    className={platformField}
                                />
                            </div>
                        </div>
                        <div className="grid gap-1.5">
                            <label htmlFor={noteId} className={platformFieldLabel}>
                                {t('note')}
                            </label>
                            <textarea
                                id={noteId}
                                value={note}
                                onChange={(event) => setNote(event.target.value)}
                                maxLength={NOTE_MAX}
                                rows={2}
                                placeholder={t('notePlaceholder')}
                                className={`${platformField} py-2`}
                            />
                        </div>
                        <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                            {t('addHint')}
                        </p>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <button type="submit" disabled={busy} className={platformPrimaryButton}>
                                {busy ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                )}
                                {t('add')}
                            </button>
                            {error && (
                                <p role="alert" className={platformErrorText}>
                                    {error}
                                </p>
                            )}
                        </div>
                    </>
                )}
            </form>

            <PlatformConfirmDialog
                open={removing !== null}
                onOpenChange={(open) => !open && setRemoving(null)}
                title={t('removeTitle')}
                description={t('removeDescription', {
                    title: isolated(
                        removing ? (locale === 'en' && removing.titleEn) || removing.title : '',
                        page,
                    ),
                })}
                confirmLabel={t('remove')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void remove()}
                pending={removeBusy}
                error={removeError}
                destructive
            />
        </div>
    );
}
