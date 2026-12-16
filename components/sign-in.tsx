'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getProviders, signIn, useSession } from 'next-auth/react';
import { getKeycloakAuthorizationParams } from '@/lib/keycloak-sign-in';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { PlatformPageHeader, PlatformPageShell } from '@/components/platform-page-shell';
import { Button } from '@/components/ui/button';
import { getLocaleHomePath, getSafeReturnPath } from '@/lib/safe-navigation';

type SignInPhase = 'loading' | 'redirecting' | 'error' | 'no-provider';

const AUTH_REQUEST_TIMEOUT_MS = 15_000;

class AuthRequestTimeoutError extends Error {
    constructor() {
        super('Authentication request timed out');
        this.name = 'AuthRequestTimeoutError';
    }
}

function withAuthRequestTimeout<T>(request: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        const timeout = window.setTimeout(
            () => reject(new AuthRequestTimeoutError()),
            AUTH_REQUEST_TIMEOUT_MS,
        );

        request.then(resolve, reject).finally(() => window.clearTimeout(timeout));
    });
}

function isAuthenticationLoop(path: string): boolean {
    const pathname = path.split(/[?#]/, 1)[0];
    return /\/(?:login|logout)$/.test(pathname);
}

export function SignIn() {
    const t = useTranslations('auth');
    const tCommon = useTranslations('common');
    const locale = useLocale();
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session, status } = useSession();
    const signInAttempted = useRef(false);
    const queryError = searchParams.get('error');
    const tPage = useTranslations('auth.signInPage');
    const [phase, setPhase] = useState<SignInPhase>(queryError ? 'error' : 'loading');
    const [errorCode, setErrorCode] = useState<string | null>(queryError);

    const callbackPath = useMemo(() => {
        const fallback = getLocaleHomePath(pathname);
        const candidate = searchParams.get('callbackUrl') ?? searchParams.get('returnTo');
        const safePath = getSafeReturnPath(
            candidate,
            fallback,
            typeof window === 'undefined' ? undefined : window.location.origin,
        );

        return isAuthenticationLoop(safePath) ? fallback : safePath;
    }, [pathname, searchParams]);

    const beginSignIn = useCallback(async () => {
        setErrorCode(null);
        setPhase('loading');

        try {
            const providers = await withAuthRequestTimeout(getProviders());
            const provider = providers?.keycloak ?? Object.values(providers ?? {})[0];

            if (!provider) {
                setPhase('no-provider');
                return;
            }

            setPhase('redirecting');
            await withAuthRequestTimeout(
                signIn(
                    provider.id,
                    { callbackUrl: callbackPath },
                    provider.id === 'keycloak'
                        ? getKeycloakAuthorizationParams({ locale })
                        : undefined,
                ),
            );
        } catch (error) {
            setErrorCode(
                error instanceof AuthRequestTimeoutError
                    ? 'AuthenticationRequestTimedOut'
                    : 'ProviderRequestFailed',
            );
            setPhase('error');
        }
    }, [callbackPath]);

    useEffect(() => {
        if (status !== 'loading' || queryError) return;

        const timeout = window.setTimeout(() => {
            setErrorCode('SessionRequestTimedOut');
            setPhase('error');
        }, AUTH_REQUEST_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [queryError, status]);

    useEffect(() => {
        if (status === 'authenticated' && session) {
            router.replace(callbackPath);
            return;
        }

        if (status !== 'unauthenticated' || signInAttempted.current || queryError) {
            return;
        }

        signInAttempted.current = true;
        void beginSignIn();
    }, [beginSignIn, callbackPath, queryError, router, session, status]);

    const retry = () => {
        signInAttempted.current = true;
        void beginSignIn();
    };

    const isBusy = phase === 'loading' || phase === 'redirecting';
    const isError = phase === 'error' || phase === 'no-provider';
    const statusTitle =
        phase === 'no-provider'
            ? tPage('noProviderTitle')
            : phase === 'error'
              ? tPage('errorTitle')
              : t('signingIn');
    const statusDescription =
        phase === 'no-provider'
            ? tPage('noProviderDescription')
            : phase === 'error'
              ? errorCode === 'AccessDenied'
                  ? tPage('deniedDescription')
                  : tPage('errorDescription')
              : t('redirecting');

    return (
        <PlatformPageShell contentClassName="max-w-5xl space-y-8 md:space-y-10">
            <PlatformPageHeader
                eyebrow={tPage('eyebrow')}
                icon={ShieldCheck}
                title={tPage('title')}
                description={tPage('description')}
            />

            <section className="platform-panel grid overflow-hidden lg:grid-cols-[0.8fr_1.2fr]">
                <div className="relative overflow-hidden bg-[var(--platform-violet-strong)] p-6 text-white dark:text-[var(--platform-on-accent)] sm:p-8 lg:p-10">
                    <div
                        className="absolute -end-8 -top-8 h-32 w-32 border-[18px] border-[var(--platform-citron)] opacity-90"
                        aria-hidden="true"
                    />
                    <p className="relative text-xs font-bold uppercase tracking-[0.18em] text-[var(--platform-on-violet-accent)]">
                        MLCompete / ID
                    </p>
                    <h2 className="relative mt-8 max-w-sm text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
                        {tPage('secureTitle')}
                    </h2>
                    <p className="relative mt-4 max-w-md text-sm leading-6 opacity-85">
                        {tPage('secureDescription')}
                    </p>
                </div>

                <div className="flex min-h-72 flex-col justify-between gap-8 bg-[var(--platform-paper)] p-6 sm:p-8 lg:p-10">
                    <div
                        className="flex items-start gap-4"
                        role={isError ? 'alert' : 'status'}
                        aria-live={isError ? 'assertive' : 'polite'}
                        aria-busy={isBusy}
                    >
                        <span
                            className={`grid h-12 w-12 shrink-0 place-items-center border ${
                                isError
                                    ? 'border-[var(--platform-coral)] bg-[color-mix(in_oklch,var(--platform-coral)_14%,transparent)] text-[var(--platform-coral-strong)]'
                                    : 'border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] text-[var(--platform-violet)]'
                            }`}
                        >
                            {isError ? (
                                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                            ) : (
                                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                            )}
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]">
                                {statusTitle}
                            </h2>
                            <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted)]">
                                {statusDescription}
                            </p>
                            {errorCode && phase === 'error' ? (
                                <p className="mt-3 font-mono text-xs text-[var(--platform-ink-muted)]">
                                    {tCommon('error')}: {errorCode}
                                </p>
                            ) : null}
                        </div>
                    </div>

                    <div className="border-t border-[var(--platform-line)] pt-5">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--platform-ink-muted)]">
                            {tPage('destination')}
                        </p>
                        <p className="mt-2 break-all font-mono text-sm text-[var(--platform-ink)]">
                            {callbackPath}
                        </p>
                        {isError ? (
                            <Button
                                type="button"
                                onClick={retry}
                                className="mt-5 min-h-11 rounded-none bg-[var(--platform-violet)] px-5 text-white shadow-none hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]"
                            >
                                {tCommon('retry')}
                                <ArrowRight
                                    className="ms-2 h-4 w-4 rtl:rotate-180"
                                    aria-hidden="true"
                                />
                            </Button>
                        ) : null}
                    </div>
                </div>
            </section>
        </PlatformPageShell>
    );
}
