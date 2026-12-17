import type { Metadata } from 'next';
import { notFound, redirect, unstable_rethrow } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AlertTriangle, ArrowLeft, Lock, RotateCcw } from 'lucide-react';

import { platformSecondaryButton } from '@/components/platform-control-styles';
import { PlatformEmptyState, PlatformPageShell } from '@/components/platform-page-shell';
import { TheorySessionPlayer } from '@/components/theory/theory-session-player';
import { Link } from '@/i18n/routing';
import { getSession } from '@/lib/auth';
import { fetchTheorySession, TheoryError, type TheorySession } from '@/lib/theory';
import type { Locale } from '@/lib/types';
import { withMessages } from '@/lib/page-messages';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'theory' });
    return {
        title: `${t('title')} - MLCompete`,
        robots: { index: false, follow: false },
    };
}

type Loaded =
    | { kind: 'found'; session: TheorySession }
    | { kind: 'not-found' }
    | { kind: 'closed' }
    | { kind: 'error' };

async function loadSession(id: number): Promise<Loaded> {
    try {
        return { kind: 'found', session: await fetchTheorySession(id) };
    } catch (error) {
        unstable_rethrow(error);
        if (error instanceof TheoryError) {
            if (error.status === 404) return { kind: 'not-found' };
            if (error.status === 403) return { kind: 'closed' };
        }
        console.error('[Theory] Failed to load a session:', error);
        return { kind: 'error' };
    }
}

/** A daily quiz, a review of mistakes or a simulation, running or finished (task T-17). */
async function TheorySessionPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
    const { locale: localeParam, id: idParam } = await params;
    const locale = localeParam as Locale;
    setRequestLocale(locale);
    if (!/^\d{1,15}$/.test(idParam)) notFound();
    const id = Number(idParam);

    const account = await getSession();
    if (!account) {
        redirect(
            `/${locale}/login?callbackUrl=${encodeURIComponent(`/${locale}/theory/session/${id}`)}`,
        );
    }

    const [t, tCommon, loaded] = await Promise.all([
        getTranslations('theory'),
        getTranslations('common'),
        loadSession(id),
    ]);
    if (loaded.kind === 'not-found') notFound();

    if (loaded.kind !== 'found') {
        const closed = loaded.kind === 'closed';
        return (
            <PlatformPageShell>
                <PlatformEmptyState
                    className="mt-6"
                    icon={closed ? Lock : AlertTriangle}
                    title={closed ? t('errors.closed') : t('errors.session')}
                    action={
                        closed ? (
                            <Link href="/" className={platformSecondaryButton}>
                                <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                                {t('backHome')}
                            </Link>
                        ) : (
                            <Link
                                href={`/theory/session/${id}`}
                                className={platformSecondaryButton}
                            >
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                {tCommon('retry')}
                            </Link>
                        )
                    }
                />
            </PlatformPageShell>
        );
    }

    return (
        <PlatformPageShell contentClassName="max-w-3xl">
            <p className="mb-5">
                <Link
                    href="/theory"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--platform-violet-strong)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:text-[var(--platform-violet)]"
                >
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    {t('backToTrainer')}
                </Link>
            </p>
            <TheorySessionPlayer initial={loaded.session} />
        </PlatformPageShell>
    );
}

export default withMessages(['theory'], TheorySessionPage);
