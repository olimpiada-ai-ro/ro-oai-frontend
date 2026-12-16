'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { platformDangerButton } from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { useRouter } from '@/i18n/routing';
import { leaveClass } from '@/lib/classes';
import { isolated } from '@/lib/text-direction';

/** A student leaves a class; the teacher stops seeing their progress (task T-16). */
export function ClassLeaveButton({ classId, className }: { classId: number; className: string }) {
    const t = useTranslations('classes.leave');
    const tCommon = useTranslations('common');
    const page = useDirection();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const leave = async () => {
        setLeaving(true);
        setError(null);
        try {
            await leaveClass(classId);
            router.push('/classes');
        } catch (caught) {
            console.error('[Classes] Leaving the class failed:', caught);
            setError(t('error'));
            setLeaving(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setError(null);
                    setOpen(true);
                }}
                className={platformDangerButton}
            >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t('button')}
            </button>
            <PlatformConfirmDialog
                open={open}
                onOpenChange={setOpen}
                title={t('title', { name: isolated(className, page) })}
                description={t('description')}
                confirmLabel={t('button')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void leave()}
                pending={leaving}
                error={error}
                destructive
            />
        </>
    );
}
