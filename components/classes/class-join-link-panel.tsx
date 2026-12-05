'use client';

import { useId, useRef, useState } from 'react';
import { Check, Copy, Link2, Link2Off, Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    platformDangerButton,
    platformErrorText,
    platformField,
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { generateJoinLink, revokeJoinLink } from '@/lib/classes';

/**
 * The teacher's join link (task T-16). Only the link's hash is stored, so the link itself
 * is shown once, right after it is made; making a new one closes the old one.
 */
export function ClassJoinLinkPanel({
    classId,
    initialActive,
}: {
    classId: number;
    initialActive: boolean;
}) {
    const t = useTranslations('classes.joinLink');
    const tCommon = useTranslations('common');
    const fieldId = useId();
    const fieldRef = useRef<HTMLInputElement>(null);
    const [active, setActive] = useState(initialActive);
    const [link, setLink] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [confirm, setConfirm] = useState<'replace' | 'revoke' | null>(null);

    const generate = async () => {
        setBusy(true);
        setError(null);
        try {
            const created = await generateJoinLink(classId);
            setLink(created.url);
            setActive(true);
            setCopied(false);
            setConfirm(null);
        } catch (caught) {
            console.error('[Classes] Opening a join link failed:', caught);
            setError(t('error'));
        } finally {
            setBusy(false);
        }
    };

    const revoke = async () => {
        setBusy(true);
        setError(null);
        try {
            await revokeJoinLink(classId);
            setLink(null);
            setActive(false);
            setConfirm(null);
        } catch (caught) {
            console.error('[Classes] Closing the join link failed:', caught);
            setError(t('error'));
        } finally {
            setBusy(false);
        }
    };

    const copy = async () => {
        if (!link) return;
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
        } catch {
            // Without clipboard access the teacher copies by hand: select the link.
            fieldRef.current?.select();
        }
    };

    return (
        <div className="space-y-4">
            <p className="text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                {active ? t('active') : t('inactive')}
            </p>

            {link && (
                <div className="space-y-2 border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] p-4">
                    <label
                        htmlFor={fieldId}
                        className="text-sm font-bold text-[var(--platform-ink)]"
                    >
                        {t('newLink')}
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                            id={fieldId}
                            ref={fieldRef}
                            readOnly
                            value={link}
                            onFocus={(event) => event.currentTarget.select()}
                            className={`${platformField} font-mono text-xs`}
                        />
                        <button type="button" onClick={copy} className={platformPrimaryButton}>
                            {copied ? (
                                <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                                <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                            {copied ? t('copied') : t('copy')}
                        </button>
                    </div>
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t('shownOnce')}
                    </p>
                    <span role="status" className="sr-only">
                        {copied ? t('copied') : ''}
                    </span>
                </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => (active ? setConfirm('replace') : void generate())}
                    className={link ? platformSecondaryButton : platformPrimaryButton}
                >
                    {busy && confirm === null ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : active ? (
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    ) : (
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    {active ? t('replace') : t('generate')}
                </button>
                {active && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirm('revoke')}
                        className={platformDangerButton}
                    >
                        <Link2Off className="h-4 w-4" aria-hidden="true" />
                        {t('revoke')}
                    </button>
                )}
            </div>
            {error && confirm === null && (
                <p role="alert" className={platformErrorText}>
                    {error}
                </p>
            )}

            <PlatformConfirmDialog
                open={confirm === 'replace'}
                onOpenChange={(open) => !open && setConfirm(null)}
                title={t('replaceTitle')}
                description={t('replaceDescription')}
                confirmLabel={t('replaceConfirm')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void generate()}
                pending={busy}
                error={error}
            />
            <PlatformConfirmDialog
                open={confirm === 'revoke'}
                onOpenChange={(open) => !open && setConfirm(null)}
                title={t('revokeTitle')}
                description={t('revokeDescription')}
                confirmLabel={t('revoke')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void revoke()}
                pending={busy}
                error={error}
                destructive
            />
        </div>
    );
}
