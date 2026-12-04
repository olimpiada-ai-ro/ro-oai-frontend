'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Flame } from 'lucide-react';

import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import {
    fetchPracticePreferences,
    updatePracticePreferences,
    type PracticePreferences,
    type PracticePreferencesChange,
    type StreakMode,
} from '@/lib/practice-preferences';

type Status = 'idle' | 'saving' | 'saved' | 'error';

const STREAK_MODES: StreakMode[] = ['DAILY', 'WEEKLY'];

/** A switch with its label and what it turns on; the whole 44px strip around it is tappable. */
function SwitchRow({
    id,
    label,
    checked,
    disabled = false,
    onChange,
    children,
}: {
    id: string;
    label: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
    children: ReactNode;
}) {
    const descriptionId = `${id}-description`;
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 border-b border-[var(--platform-line)] px-4 py-4 sm:px-6">
            <div className="min-w-0">
                <Label
                    htmlFor={id}
                    className="cursor-pointer text-sm font-semibold text-[var(--platform-ink)] sm:text-base"
                >
                    {label}
                </Label>
                <div
                    id={descriptionId}
                    className="mt-1 max-w-2xl space-y-1 text-sm leading-6 text-[var(--platform-ink-muted)]"
                >
                    {children}
                </div>
            </div>
            <span className="grid h-11 w-14 shrink-0 place-items-center">
                <Switch
                    id={id}
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={onChange}
                    aria-describedby={descriptionId}
                    className="relative h-7 w-12 rounded-none border border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] data-[state=checked]:bg-[var(--platform-violet)] data-[state=unchecked]:bg-[var(--platform-paper-strong)] [&>span]:rounded-none [&>span]:bg-[var(--platform-paper)] data-[state=checked]:[&>span]:bg-[var(--platform-citron)]"
                />
            </span>
        </div>
    );
}

/**
 * The weekly digest email (task T-14, off until the student turns it on), the recap
 * email after a round they took part in (task R-06, on until they turn it off) and how
 * their streak counts (task T-20). Each change is saved at once.
 */
export function PracticePreferencesSection() {
    const t = useTranslations('settings.practice');
    const baseId = useId();
    const [preferences, setPreferences] = useState<PracticePreferences | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [status, setStatus] = useState<Status>('idle');

    useEffect(() => {
        let cancelled = false;
        void fetchPracticePreferences().then((loaded) => {
            if (cancelled) return;
            if (loaded) setPreferences(loaded);
            else setLoadFailed(true);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    async function save(change: PracticePreferencesChange) {
        if (!preferences) return;
        const previous = preferences;
        setPreferences({ ...preferences, ...change });
        setStatus('saving');
        const saved = await updatePracticePreferences(change);
        if (saved) {
            setPreferences(saved);
            setStatus('saved');
        } else {
            setPreferences(previous);
            setStatus('error');
        }
    }

    const streakLabelId = `${baseId}-streak`;

    return (
        <section
            aria-labelledby={`${baseId}-title`}
            className="platform-panel mt-6 overflow-hidden"
        >
            <header className="flex items-start gap-3 border-b border-[var(--platform-line)] px-4 py-5 sm:px-6">
                <Flame aria-hidden="true" className="mt-1 size-5 shrink-0" />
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

            {loadFailed ? (
                <p
                    role="alert"
                    className="px-4 py-5 text-sm text-[var(--platform-ink-muted)] sm:px-6"
                >
                    {t('loadError')}
                </p>
            ) : !preferences ? (
                <p className="px-4 py-5 text-sm text-[var(--platform-ink-muted)] sm:px-6">
                    {t('loading')}
                </p>
            ) : (
                <>
                    <SwitchRow
                        id={`${baseId}-digest`}
                        label={t('digestLabel')}
                        checked={preferences.weeklyDigest}
                        disabled={!preferences.digestAvailable && !preferences.weeklyDigest}
                        onChange={(checked) => void save({ weeklyDigest: checked })}
                    >
                        <p>
                            {preferences.digestAvailable
                                ? t('digestDescription')
                                : t('digestUnavailable')}
                        </p>
                        <p>{t('digestUnder16')}</p>
                    </SwitchRow>

                    <SwitchRow
                        id={`${baseId}-recap`}
                        label={t('recapLabel')}
                        checked={preferences.roundRecap}
                        onChange={(checked) => void save({ roundRecap: checked })}
                    >
                        <p>{t('recapDescription')}</p>
                    </SwitchRow>

                    <div className="px-4 py-4 sm:px-6">
                        <p
                            id={streakLabelId}
                            className="text-sm font-semibold text-[var(--platform-ink)] sm:text-base"
                        >
                            {t('streakLabel')}
                        </p>
                        <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {t('streakDescription')}
                        </p>
                        <RadioGroup
                            aria-labelledby={streakLabelId}
                            value={preferences.streakMode}
                            onValueChange={(value) =>
                                void save({ streakMode: value as StreakMode })
                            }
                            className="mt-3 grid gap-2 sm:grid-cols-2"
                        >
                            {STREAK_MODES.map((mode) => {
                                const id = `${baseId}-streak-${mode}`;
                                return (
                                    <Label
                                        key={mode}
                                        htmlFor={id}
                                        className="flex min-h-11 cursor-pointer items-start gap-3 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-3 py-3 hover:border-[var(--platform-violet)] has-[[data-state=checked]]:border-[var(--platform-violet)] has-[[data-state=checked]]:bg-[var(--platform-paper-strong)]"
                                    >
                                        <RadioGroupItem id={id} value={mode} className="mt-0.5" />
                                        <span className="grid gap-0.5">
                                            <span className="text-sm font-semibold text-[var(--platform-ink)]">
                                                {t(`streak.${mode}.label`)}
                                            </span>
                                            <span className="text-sm font-normal text-[var(--platform-ink-muted)]">
                                                {t(`streak.${mode}.hint`)}
                                            </span>
                                        </span>
                                    </Label>
                                );
                            })}
                        </RadioGroup>
                    </div>

                    <p
                        role="status"
                        aria-live="polite"
                        className="min-h-6 border-t border-[var(--platform-line)] px-4 py-2 text-sm text-[var(--platform-ink-muted)] sm:px-6"
                    >
                        {status === 'saving'
                            ? t('saving')
                            : status === 'saved'
                              ? t('saved')
                              : status === 'error'
                                ? t('saveError')
                                : null}
                    </p>
                </>
            )}
        </section>
    );
}
