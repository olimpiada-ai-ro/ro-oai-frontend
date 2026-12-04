'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, MailX } from 'lucide-react';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { Button } from '@/components/ui/button';
import { Link, useRouter } from '@/i18n/routing';
import { confirmUnsubscribe, unsubscribeTopic, type UnsubscribeOutcome } from '@/lib/unsubscribe';

type State = 'idle' | 'working' | Exclude<UnsubscribeOutcome, 'done'>;

/**
 * Confirms an unsubscribe link before applying it (task S-25), so that mail scanners
 * that open links don't unsubscribe anyone.
 */
export function UnsubscribeConfirm({ token }: { token: string }) {
    const t = useTranslations('auth.unsubscribe');
    const router = useRouter();
    const [state, setState] = useState<State>(token ? 'idle' : 'invalid');
    const topic = token ? unsubscribeTopic(token) : null;

    async function handleConfirm() {
        setState('working');
        const outcome = await confirmUnsubscribe(token);
        if (outcome === 'done') {
            router.replace('/unsubscribe/success');
        } else {
            setState(outcome);
        }
    }

    return (
        <PlatformPageShell contentClassName="max-w-3xl space-y-8 md:space-y-10">
            <PlatformPageHeader
                eyebrow="MLCompete"
                icon={MailX}
                title={t('title')}
                description={t('description')}
            />
            <section className="platform-panel space-y-6 bg-[var(--platform-paper)] p-6 sm:p-8">
                {state === 'invalid' ? (
                    <p
                        role="alert"
                        className="text-lg leading-8 text-[var(--platform-ink-muted-strong)]"
                    >
                        {t('invalid')}
                    </p>
                ) : (
                    <>
                        <p className="text-lg font-semibold leading-8 text-[var(--platform-ink)]">
                            {topic
                                ? t('question', { topic: t(`topic.${topic}`) })
                                : t('questionUnknown')}
                        </p>
                        <p className="text-sm leading-6 text-[var(--platform-ink-muted)]">
                            {t('serviceNote')}
                        </p>
                        {state === 'error' && (
                            <p
                                role="alert"
                                className="text-sm font-semibold text-red-700 dark:text-red-300"
                            >
                                {t('error')}
                            </p>
                        )}
                    </>
                )}
                <div className="flex flex-wrap gap-3 border-t border-[var(--platform-line)] pt-6">
                    {state === 'invalid' ? (
                        <Button asChild className="min-h-11 rounded-none">
                            <Link href="/settings">{t('settings')}</Link>
                        </Button>
                    ) : (
                        <>
                            <Button
                                type="button"
                                onClick={() => void handleConfirm()}
                                disabled={state === 'working'}
                                className="min-h-11 rounded-none bg-[var(--platform-violet)] px-5 text-white shadow-none hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]"
                            >
                                {state === 'working' && (
                                    <Loader2
                                        className="me-2 h-4 w-4 animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                {state === 'working' ? t('working') : t('confirm')}
                            </Button>
                            <Button asChild variant="outline" className="min-h-11 rounded-none">
                                <Link href="/">{t('keep')}</Link>
                            </Button>
                        </>
                    )}
                </div>
            </section>
        </PlatformPageShell>
    );
}
