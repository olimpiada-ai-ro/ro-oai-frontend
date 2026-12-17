'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight, MailCheck } from 'lucide-react';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { EmailVisibilityError, verifyPublicEmail } from '@/lib/email-visibility';
import { isolated } from '@/lib/text-direction';

type VerifyState =
    | { kind: 'verifying' }
    | { kind: 'success'; username: string | null }
    | { kind: 'expired' }
    | { kind: 'invalid' }
    | { kind: 'missingToken' }
    | { kind: 'error' };

/** Confirms a profile contact address from the single-use link sent to it. */
export function PublicEmailVerifyView() {
    const t = useTranslations('publicEmailVerify');
    const page = useDirection();
    const searchParams = useSearchParams();
    const [state, setState] = useState<VerifyState>({ kind: 'verifying' });
    // The token works once; React may run effects twice in development.
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;
        const token = searchParams.get('token');
        // Keep the token out of the address bar, history and any later referrer.
        if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState(null, '', window.location.pathname);
        }
        if (!token) {
            setState({ kind: 'missingToken' });
            return;
        }
        verifyPublicEmail(token)
            .then((result) => setState({ kind: 'success', username: result.username }))
            .catch((error: unknown) => {
                if (error instanceof EmailVisibilityError && error.status === 410) {
                    setState({ kind: 'expired' });
                } else if (error instanceof EmailVisibilityError && error.status === 404) {
                    setState({ kind: 'invalid' });
                } else {
                    setState({ kind: 'error' });
                }
            });
    }, [searchParams]);

    const message =
        state.kind === 'verifying'
            ? t('verifying')
            : state.kind === 'success'
              ? state.username
                  ? t('success', { username: isolated(state.username, page) })
                  : t('successNoUser')
              : t(state.kind);

    return (
        <PlatformPageShell contentClassName="max-w-3xl space-y-8">
            <PlatformPageHeader eyebrow="MLCompete" icon={MailCheck} title={t('title')} />
            <section className="platform-panel space-y-6 p-6 sm:p-8" aria-live="polite">
                <p
                    role={
                        state.kind === 'success' || state.kind === 'verifying' ? 'status' : 'alert'
                    }
                    className="text-lg leading-8 text-[var(--platform-ink-muted-strong)]"
                >
                    {message}
                </p>
                {state.kind !== 'verifying' ? (
                    <div className="flex flex-wrap gap-3 border-t border-[var(--platform-line)] pt-6">
                        <Button asChild variant="outline" className="min-h-11 rounded-none">
                            <Link href="/settings">{t('goToSettings')}</Link>
                        </Button>
                        <Button asChild className="min-h-11 rounded-none">
                            <Link href="/">
                                {t('goHome')}
                                <ArrowRight
                                    className="ms-2 h-4 w-4 rtl:rotate-180"
                                    aria-hidden="true"
                                />
                            </Link>
                        </Button>
                    </div>
                ) : null}
            </section>
        </PlatformPageShell>
    );
}
