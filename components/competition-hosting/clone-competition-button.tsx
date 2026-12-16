'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useState } from 'react';
import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { platformSecondaryButton } from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { useRouter } from '@/i18n/routing';
import {
    CompetitionHostingApiError,
    cloneCompetitionHostingRequest,
    cloneHostedCompetition,
} from '@/lib/competition-hosting';
import { cn } from '@/lib/utils';
import { isolated } from '@/lib/text-direction';

/**
 * Starts a new competition from an earlier hosting request or from a hosted competition
 * (task R-10). Before anything is created, the organizer reads what the copy takes over
 * and what it does not; the new draft then opens for editing.
 */
export function CloneCompetitionButton({
    source,
    name,
    className,
}: {
    source: { kind: 'request' | 'competition'; id: number };
    /** The name of what is cloned, for the question in the dialog. */
    name: string;
    className?: string;
}) {
    const t = useTranslations('competitionHosting.clone');
    const page = useDirection();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const clone = async () => {
        setPending(true);
        setError(null);
        try {
            const draft =
                source.kind === 'request'
                    ? await cloneCompetitionHostingRequest(source.id)
                    : await cloneHostedCompetition(source.id);
            toast.success(t('created'));
            // The dialog stays up until the new draft's page takes over.
            router.push(`/my-competitions/requests/${draft.id}`);
        } catch (caught) {
            console.error('[Competition hosting] Cloning failed:', caught);
            const limited = caught instanceof CompetitionHostingApiError && caught.status === 429;
            setError(limited ? t('errors.limit') : t('errors.generic'));
            setPending(false);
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
                className={cn(platformSecondaryButton, 'font-bold', className)}
            >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {t('action')}
            </button>
            <PlatformConfirmDialog
                open={open}
                onOpenChange={setOpen}
                title={t('dialogTitle', { name: isolated(name, page) })}
                description={t('dialogDescription')}
                confirmLabel={t('confirm')}
                cancelLabel={t('cancel')}
                onConfirm={() => void clone()}
                pending={pending}
                error={error}
            />
        </>
    );
}
