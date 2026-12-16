'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { AtSign, Check, Mail, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    EmailVisibilityError,
    resendEmailVisibilityConfirmation,
    updateEmailVisibility,
} from '@/lib/email-visibility';
import { PUBLIC_EMAIL_MAX_LENGTH, isValidContactEmail } from '@/lib/privacy/email';
import type { EmailVisibility, EmailVisibilitySource } from '@/lib/types';

type Status = 'idle' | 'saving' | 'saved';

export type EmailVisibilitySectionProps = {
    /** The signed-in user's account email (their own data). */
    accountEmail: string | null | undefined;
    /** The saved setting from `GET /profile/settings`; hidden when missing. */
    initial: EmailVisibility | null | undefined;
    onSaved?: (value: EmailVisibility) => void;
};

const HIDDEN: EmailVisibility = {
    enabled: false,
    enabledAt: null,
    source: null,
    customEmail: null,
    customEmailVerified: false,
    verificationSentAt: null,
    shownEmail: null,
};

/**
 * Account setting that lets a user show an email address on their public profile.
 * Off by default. When on, the user picks their account email or another address;
 * another address is shown only after it is confirmed from its own inbox.
 */
export function EmailVisibilitySection({
    accountEmail,
    initial,
    onSaved,
}: EmailVisibilitySectionProps) {
    const t = useTranslations('settings.emailVisibility');
    const format = useFormatter();
    const baseId = useId();
    const [saved, setSaved] = useState<EmailVisibility>(initial ?? HIDDEN);
    const [enabled, setEnabled] = useState(saved.enabled);
    const [source, setSource] = useState<EmailVisibilitySource>(saved.source ?? 'ACCOUNT');
    const [customEmail, setCustomEmail] = useState(saved.customEmail ?? '');
    const [status, setStatus] = useState<Status>('idle');
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        const next = initial ?? HIDDEN;
        setSaved(next);
        setEnabled(next.enabled);
        setSource(next.source ?? 'ACCOUNT');
        setCustomEmail(next.customEmail ?? '');
    }, [initial]);

    const dirty =
        enabled !== saved.enabled ||
        (enabled &&
            (source !== (saved.source ?? 'ACCOUNT') ||
                (source === 'CUSTOM' && customEmail.trim() !== (saved.customEmail ?? ''))));
    const pendingConfirmation =
        saved.enabled && saved.source === 'CUSTOM' && !saved.customEmailVerified;

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setNotice(null);
        if (enabled && source === 'CUSTOM' && !isValidContactEmail(customEmail)) {
            setError(t('invalidAddress'));
            return;
        }
        setStatus('saving');
        try {
            const result = await updateEmailVisibility({
                enabled,
                source: enabled ? source : null,
                customEmail: enabled && source === 'CUSTOM' ? customEmail.trim() : null,
            });
            setSaved(result);
            setEnabled(result.enabled);
            setSource(result.source ?? 'ACCOUNT');
            setCustomEmail(result.customEmail ?? '');
            setStatus('saved');
            onSaved?.(result);
        } catch (saveError) {
            setStatus('idle');
            setError(errorMessage(saveError));
        }
    }

    async function handleResend() {
        setError(null);
        setNotice(null);
        try {
            const result = await resendEmailVisibilityConfirmation();
            setSaved(result);
            setNotice(t('resent'));
            onSaved?.(result);
        } catch (resendError) {
            setError(errorMessage(resendError));
        }
    }

    function errorMessage(cause: unknown): string {
        if (cause instanceof EmailVisibilityError) {
            if (cause.status === 400) return t('invalidAddress');
            if (cause.status === 429) return t('tooSoon');
        }
        return t('saveError');
    }

    const switchId = `${baseId}-enabled`;
    const switchDescriptionId = `${baseId}-enabled-description`;
    const customId = `${baseId}-custom`;
    const customHintId = `${baseId}-custom-hint`;

    return (
        <section
            aria-labelledby={`${baseId}-title`}
            className="platform-panel mt-6 overflow-hidden"
        >
            <header className="flex items-start gap-3 border-b border-[var(--platform-line)] px-4 py-5 sm:px-6">
                <Mail aria-hidden="true" className="mt-1 size-5 shrink-0" />
                <div className="min-w-0">
                    <h2
                        id={`${baseId}-title`}
                        className="text-lg font-semibold text-[var(--platform-ink)]"
                    >
                        {t('title')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                        {t('description')}
                    </p>
                </div>
            </header>

            <form onSubmit={handleSubmit} noValidate>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
                    <div className="min-w-0">
                        <Label
                            htmlFor={switchId}
                            className="cursor-pointer text-sm font-semibold text-[var(--platform-ink)] sm:text-base"
                        >
                            {t('switchLabel')}
                        </Label>
                        <p
                            id={switchDescriptionId}
                            className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]"
                        >
                            {t('switchDescription')}
                        </p>
                    </div>
                    <span className="grid h-11 w-14 shrink-0 place-items-center">
                        <Switch
                            id={switchId}
                            checked={enabled}
                            onCheckedChange={(checked) => {
                                setEnabled(checked);
                                setStatus('idle');
                            }}
                            aria-describedby={switchDescriptionId}
                            className="relative h-7 w-12 rounded-none border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] data-[state=checked]:bg-[var(--platform-violet)] data-[state=unchecked]:bg-[var(--platform-paper-strong)] [&>span]:rounded-none [&>span]:bg-[var(--platform-paper)] data-[state=checked]:[&>span]:bg-[var(--platform-citron)]"
                        />
                    </span>
                </div>

                {enabled ? (
                    <fieldset className="space-y-4 border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
                        <legend className="sr-only">{t('chooseLabel')}</legend>
                        <p
                            aria-hidden="true"
                            className="text-sm font-semibold text-[var(--platform-ink)]"
                        >
                            {t('chooseLabel')}
                        </p>
                        <label className="flex cursor-pointer items-start gap-3 text-sm">
                            <input
                                type="radio"
                                name={`${baseId}-source`}
                                value="ACCOUNT"
                                checked={source === 'ACCOUNT'}
                                onChange={() => {
                                    setSource('ACCOUNT');
                                    setStatus('idle');
                                }}
                                className="mt-1 size-4 accent-[var(--platform-violet)]"
                            />
                            <span>
                                <span className="font-semibold">{t('accountOption')}</span>
                                {accountEmail ? (
                                    <span className="block break-all text-[var(--platform-ink-muted)]">
                                        {t('accountOptionHint', { email: accountEmail })}
                                    </span>
                                ) : null}
                            </span>
                        </label>
                        <label className="flex cursor-pointer items-start gap-3 text-sm">
                            <input
                                type="radio"
                                name={`${baseId}-source`}
                                value="CUSTOM"
                                checked={source === 'CUSTOM'}
                                onChange={() => {
                                    setSource('CUSTOM');
                                    setStatus('idle');
                                }}
                                className="mt-1 size-4 accent-[var(--platform-violet)]"
                            />
                            <span className="font-semibold">{t('customOption')}</span>
                        </label>
                        {source === 'CUSTOM' ? (
                            <div className="ps-7">
                                <Label htmlFor={customId} className="text-sm font-semibold">
                                    {t('customLabel')}
                                </Label>
                                <Input
                                    id={customId}
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    maxLength={PUBLIC_EMAIL_MAX_LENGTH}
                                    placeholder={t('customPlaceholder')}
                                    value={customEmail}
                                    aria-describedby={customHintId}
                                    aria-invalid={error === t('invalidAddress') ? true : undefined}
                                    onChange={(event) => {
                                        setCustomEmail(event.target.value);
                                        setStatus('idle');
                                    }}
                                    className="mt-2 min-h-11 max-w-md rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper)]"
                                />
                                <p
                                    id={customHintId}
                                    className="mt-2 max-w-xl text-xs leading-5 text-[var(--platform-ink-muted)]"
                                >
                                    {t('customOptionHint')}
                                </p>
                            </div>
                        ) : null}
                    </fieldset>
                ) : null}

                <div className="space-y-3 px-4 py-4 sm:px-6">
                    <p
                        className="text-sm text-[var(--platform-ink-muted)]"
                        data-testid="email-visibility-status"
                    >
                        {!saved.enabled
                            ? t('statusHidden')
                            : pendingConfirmation
                              ? t('statusPending', { email: saved.customEmail ?? '' })
                              : saved.shownEmail
                                ? t('statusShown', { email: saved.shownEmail })
                                : t('statusHidden')}
                    </p>
                    {saved.enabled && saved.enabledAt ? (
                        <p className="text-xs text-[var(--platform-ink-muted)]">
                            {t('enabledSince', {
                                date: format.dateTime(new Date(saved.enabledAt), {
                                    dateStyle: 'medium',
                                }),
                            })}
                        </p>
                    ) : null}
                    {error ? (
                        <p
                            role="alert"
                            className="text-sm font-semibold text-[var(--platform-coral-strong)]"
                        >
                            {error}
                        </p>
                    ) : null}
                    {notice ? (
                        <p role="status" className="text-sm text-[var(--platform-ink)]">
                            {notice}
                        </p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-end gap-3">
                        {pendingConfirmation && !dirty ? (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void handleResend()}
                            >
                                <RefreshCw aria-hidden="true" className="me-2 size-4" />
                                {t('resend')}
                            </Button>
                        ) : null}
                        <Button type="submit" disabled={!dirty || status === 'saving'}>
                            {status === 'saved' && !dirty ? (
                                <Check aria-hidden="true" className="me-2 size-4" />
                            ) : (
                                <AtSign aria-hidden="true" className="me-2 size-4" />
                            )}
                            {status === 'saving'
                                ? t('saving')
                                : status === 'saved' && !dirty
                                  ? t('saved')
                                  : t('save')}
                        </Button>
                    </div>
                </div>
            </form>
        </section>
    );
}
