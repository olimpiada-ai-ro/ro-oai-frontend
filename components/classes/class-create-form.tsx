'use client';

import { useId, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    platformErrorText,
    platformField,
    platformFieldLabel,
    platformPrimaryButton,
} from '@/components/platform-control-styles';
import { useRouter } from '@/i18n/routing';
import { ClassesError, createClass } from '@/lib/classes';

export const CLASS_NAME_MAX = 120;
export const CLASS_DESCRIPTION_MAX = 500;

/** A new class, for teachers an administrator approved (task T-16). */
export function ClassCreateForm() {
    const t = useTranslations('classes.create');
    const router = useRouter();
    const nameId = useId();
    const descriptionId = useId();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!name.trim()) {
            setError(t('nameRequired'));
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const created = await createClass({
                name: name.trim(),
                description: description.trim(),
            });
            router.push(`/classes/${created.id}`);
        } catch (caught) {
            console.error('[Classes] Creating a class failed:', caught);
            const status = caught instanceof ClassesError ? caught.status : 0;
            setError(
                status === 409 ? t('tooMany') : status === 403 ? t('notApproved') : t('error'),
            );
            setSaving(false);
        }
    };

    return (
        <form onSubmit={submit} className="grid gap-4" noValidate>
            <div className="grid gap-1.5">
                <label htmlFor={nameId} className={platformFieldLabel}>
                    {t('name')}
                </label>
                <input
                    id={nameId}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={CLASS_NAME_MAX}
                    required
                    autoComplete="off"
                    placeholder={t('namePlaceholder')}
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
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={CLASS_DESCRIPTION_MAX}
                    rows={2}
                    placeholder={t('descriptionPlaceholder')}
                    className={`${platformField} py-2`}
                />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button type="submit" disabled={saving} className={platformPrimaryButton}>
                    {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {t('submit')}
                </button>
                {error && (
                    <p role="alert" className={platformErrorText}>
                        {error}
                    </p>
                )}
            </div>
        </form>
    );
}
