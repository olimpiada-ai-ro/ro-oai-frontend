'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useId, useState, useTransition } from 'react';
import { Loader2, Save, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CLASS_DESCRIPTION_MAX, CLASS_NAME_MAX } from '@/components/classes/class-create-form';
import {
    platformDangerButton,
    platformErrorText,
    platformField,
    platformFieldLabel,
    platformPrimaryButton,
} from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { useRouter } from '@/i18n/routing';
import { deleteClass, updateClass } from '@/lib/classes';
import { isolated } from '@/lib/text-direction';

/** The class's name and description, and deleting the class (task T-16). */
export function ClassSettings({
    classId,
    initialName,
    initialDescription,
}: {
    classId: number;
    initialName: string;
    initialDescription: string | null;
}) {
    const t = useTranslations('classes.settings');
    const tCommon = useTranslations('common');
    const page = useDirection();
    const router = useRouter();
    const nameId = useId();
    const descriptionId = useId();
    const [refreshing, startTransition] = useTransition();
    const [name, setName] = useState(initialName);
    const [description, setDescription] = useState(initialDescription ?? '');
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const busy = saving || refreshing;

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!name.trim()) {
            setError(t('nameRequired'));
            return;
        }
        setSaving(true);
        setSaved(false);
        setError(null);
        try {
            await updateClass(classId, { name: name.trim(), description: description.trim() });
            setSaved(true);
            startTransition(() => router.refresh());
        } catch (caught) {
            console.error('[Classes] Saving the class failed:', caught);
            setError(t('error'));
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        setDeleting(true);
        setDeleteError(null);
        try {
            await deleteClass(classId);
            router.push('/classes');
        } catch (caught) {
            console.error('[Classes] Deleting the class failed:', caught);
            setDeleteError(t('deleteError'));
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-8">
            <form onSubmit={save} noValidate className="grid max-w-2xl gap-4">
                <div className="grid gap-1.5">
                    <label htmlFor={nameId} className={platformFieldLabel}>
                        {t('name')}
                    </label>
                    <input
                        id={nameId}
                        value={name}
                        onChange={(event) => {
                            setName(event.target.value);
                            setSaved(false);
                        }}
                        maxLength={CLASS_NAME_MAX}
                        required
                        autoComplete="off"
                        className={platformField}
                    />
                </div>
                <div className="grid gap-1.5">
                    <label htmlFor={descriptionId} className={platformFieldLabel}>
                        {t('description')}
                    </label>
                    <textarea
                        id={descriptionId}
                        value={description}
                        onChange={(event) => {
                            setDescription(event.target.value);
                            setSaved(false);
                        }}
                        maxLength={CLASS_DESCRIPTION_MAX}
                        rows={2}
                        className={`${platformField} py-2`}
                    />
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button type="submit" disabled={busy} className={platformPrimaryButton}>
                        {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Save className="h-4 w-4" aria-hidden="true" />
                        )}
                        {tCommon('save')}
                    </button>
                    {error && (
                        <p role="alert" className={platformErrorText}>
                            {error}
                        </p>
                    )}
                    <p role="status" className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {saved && !busy ? t('saved') : ''}
                    </p>
                </div>
            </form>

            <div className="max-w-2xl border-t border-[var(--platform-line)] pt-6">
                <h3 className="text-base font-bold text-[var(--platform-ink)]">
                    {t('deleteTitle')}
                </h3>
                <p className="mb-4 mt-1 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                    {t('deleteDescription')}
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setDeleteError(null);
                        setDeleteOpen(true);
                    }}
                    className={platformDangerButton}
                >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t('delete')}
                </button>
            </div>

            <PlatformConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title={t('deleteConfirmTitle', { name: isolated(initialName, page) })}
                description={t('deleteConfirmDescription')}
                confirmLabel={t('delete')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void remove()}
                pending={deleting}
                error={deleteError}
                destructive
            />
        </div>
    );
}
