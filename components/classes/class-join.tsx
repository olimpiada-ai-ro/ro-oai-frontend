'use client';

import { InlineUserName } from '@/components/inline-user-name';
import { useDirection } from '@radix-ui/react-direction';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Loader2, LogIn, School, Users, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useLocale, useTranslations } from 'next-intl';

import {
    platformErrorText,
    platformPanel,
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import { Link, useRouter } from '@/i18n/routing';
import {
    ClassesError,
    forgetJoinToken,
    joinClass,
    previewJoin,
    readJoinToken,
    rememberJoinToken,
    type ClassJoinPreview,
} from '@/lib/classes';
import { textDirection } from '@/lib/text-direction';

type State =
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'invalid' }
    | { kind: 'error' }
    | { kind: 'preview'; token: string; preview: ClassJoinPreview };

function storage(): Storage | null {
    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}

/**
 * Joining a class through its teacher's link (task T-16). The link's token is in the
 * address's fragment, so no server log ever holds it; it is kept for this tab while the
 * student signs in. Before joining, the student reads what the teacher will see.
 */
export function ClassJoin() {
    const t = useTranslations('classes.join');
    const page = useDirection();
    const locale = useLocale();
    const router = useRouter();
    const { status } = useSession();
    const [state, setState] = useState<State>({ kind: 'loading' });
    const [joining, setJoining] = useState(false);
    const [joinError, setJoinError] = useState<string | null>(null);

    useEffect(() => {
        if (status === 'loading') return;
        const store = storage();
        const token = readJoinToken(window.location.hash, store);
        if (!token) {
            setState({ kind: 'missing' });
            return;
        }
        if (store) rememberJoinToken(token, store);
        if (window.location.hash) {
            // Keep the token out of the address bar, the history and screenshots.
            window.history.replaceState(
                window.history.state,
                '',
                window.location.pathname + window.location.search,
            );
        }
        let cancelled = false;
        previewJoin(token)
            .then((preview) => {
                if (!cancelled) setState({ kind: 'preview', token, preview });
            })
            .catch((caught: unknown) => {
                if (cancelled) return;
                console.error('[Classes] Reading the join link failed:', caught);
                const notFound = caught instanceof ClassesError && caught.status === 404;
                if (notFound && store) forgetJoinToken(store);
                setState({ kind: notFound ? 'invalid' : 'error' });
            });
        return () => {
            cancelled = true;
        };
    }, [status]);

    const forget = () => {
        const store = storage();
        if (store) forgetJoinToken(store);
    };

    const join = async () => {
        if (state.kind !== 'preview') return;
        setJoining(true);
        setJoinError(null);
        try {
            const joined = await joinClass(state.token);
            forget();
            router.replace(`/classes/${joined.id}`);
        } catch (caught) {
            console.error('[Classes] Joining the class failed:', caught);
            const code = caught instanceof ClassesError ? caught.status : 0;
            if (code === 404) {
                forget();
                setState({ kind: 'invalid' });
            } else {
                setJoinError(
                    code === 403 ? t('profileNeeded') : code === 409 ? t('full') : t('error'),
                );
            }
            setJoining(false);
        }
    };

    if (state.kind === 'loading') {
        return (
            <p
                role="status"
                className="mt-10 flex items-center gap-2 text-sm text-[var(--platform-ink-muted-strong)]"
            >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t('loading')}
            </p>
        );
    }

    if (state.kind !== 'preview') {
        const title =
            state.kind === 'missing'
                ? t('missing.title')
                : state.kind === 'invalid'
                  ? t('invalid.title')
                  : t('failed.title');
        const description =
            state.kind === 'missing'
                ? t('missing.description')
                : state.kind === 'invalid'
                  ? t('invalid.description')
                  : t('failed.description');
        return (
            <div className={`${platformPanel} mt-10 max-w-2xl p-6 sm:p-8`}>
                <AlertTriangle
                    className="h-6 w-6 text-[var(--platform-coral-strong)]"
                    aria-hidden="true"
                />
                <h2 className="mt-3 text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]">
                    {title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                    {description}
                </p>
                <div className="mt-5">
                    <Link href="/classes" className={platformSecondaryButton}>
                        {t('toMyClasses')}
                    </Link>
                </div>
            </div>
        );
    }

    const { preview } = state;
    const signedIn = status === 'authenticated';
    const sees = ['name', 'activity', 'solved', 'path', 'assignments'] as const;
    const hidden = ['email', 'code', 'rounds'] as const;

    return (
        <div className={`${platformPanel} mt-10 max-w-3xl`}>
            <div className="border-b border-[var(--platform-line)] bg-[var(--platform-paper-strong)] p-6 sm:p-8">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                    <School className="h-4 w-4" aria-hidden="true" />
                    {t('invitedTo')}
                </p>
                <h2
                    dir={textDirection(preview.name, page)}
                    className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[var(--platform-ink)]"
                >
                    {preview.name}
                </h2>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--platform-ink-muted-strong)]">
                    <span>
                        <InlineUserName
                            name={preview.teacherName}
                            identityPresentation={preview.teacherIdentityPresentation}
                            formatName={(name) => t('teacher', { name })}
                        />
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <Users className="h-4 w-4" aria-hidden="true" />
                        {t('students', { count: preview.memberCount })}
                    </span>
                </p>
                {preview.description && (
                    <p
                        dir={textDirection(preview.description, page)}
                        className="mt-3 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink)]"
                    >
                        {preview.description}
                    </p>
                )}
            </div>

            <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
                <div>
                    <h3 className="text-sm font-bold text-[var(--platform-ink)]">
                        {t('sees.title')}
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        {sees.map((key) => (
                            <li key={key} className="flex gap-2">
                                <Check
                                    className="mt-1 h-4 w-4 shrink-0 text-[var(--platform-violet)]"
                                    aria-hidden="true"
                                />
                                <span>{t(`sees.${key}`)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <div>
                    <h3 className="text-sm font-bold text-[var(--platform-ink)]">
                        {t('hidden.title')}
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                        {hidden.map((key) => (
                            <li key={key} className="flex gap-2">
                                <X
                                    className="mt-1 h-4 w-4 shrink-0 text-[var(--platform-ink-muted)]"
                                    aria-hidden="true"
                                />
                                <span>{t(`hidden.${key}`)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="border-t border-[var(--platform-line)] p-6 sm:p-8">
                {preview.ownClass ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-semibold text-[var(--platform-ink)]">
                            {t('ownClass')}
                        </p>
                        <Link
                            href={`/classes/${preview.classId}`}
                            onClick={forget}
                            className={platformPrimaryButton}
                        >
                            {t('openDashboard')}
                            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        </Link>
                    </div>
                ) : preview.alreadyMember ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-semibold text-[var(--platform-ink)]">
                            {t('alreadyMember')}
                        </p>
                        <Link
                            href={`/classes/${preview.classId}`}
                            onClick={forget}
                            className={platformPrimaryButton}
                        >
                            {t('openClass')}
                            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        </Link>
                    </div>
                ) : preview.full ? (
                    <p className="text-sm font-semibold text-[var(--platform-ink)]">{t('full')}</p>
                ) : !signedIn ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="max-w-[48ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                            {t('signInPrompt')}
                        </p>
                        <Link
                            href={`/login?callbackUrl=${encodeURIComponent(`/${locale}/classes/join`)}`}
                            className={`${platformPrimaryButton} shrink-0`}
                        >
                            <LogIn className="h-4 w-4" aria-hidden="true" />
                            {t('signIn')}
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <button
                                type="button"
                                onClick={join}
                                disabled={joining}
                                className={platformPrimaryButton}
                            >
                                {joining ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Check className="h-4 w-4" aria-hidden="true" />
                                )}
                                {t('join')}
                            </button>
                            <Link href="/" onClick={forget} className={platformSecondaryButton}>
                                {t('notNow')}
                            </Link>
                        </div>
                        <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                            {t('leaveAnytime')}
                        </p>
                        {joinError && (
                            <p role="alert" className={platformErrorText}>
                                {joinError}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
