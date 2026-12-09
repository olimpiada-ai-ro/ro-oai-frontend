'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useCurrentUser } from '@/components/providers/current-user-provider';
import { PageLoadingIndicator } from '@/components/loading-indicators';
import { Button } from '@/components/ui/button';
import {
    buildProfileConfirmationPath,
    getProtectedRouteContext,
    isProfileConfirmationRoute,
    isProtectedGateAllowlisted,
} from '@/lib/protected-routing';

/** Layouts persist during navigation; this gate follows the current route and account. */
export function ProfileConfirmationGuard({
    children,
    confirmedAccountId,
}: {
    children: ReactNode;
    confirmedAccountId: string | null;
}) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const router = useRouter();
    const t = useTranslations('errors.serverError');
    const { status, sessionId, user, profileStatus, refetch } = useCurrentUser();
    const { locale, routePath } = getProtectedRouteContext(pathname);
    const allowlisted =
        isProtectedGateAllowlisted(routePath) || isProfileConfirmationRoute(routePath);

    // Keep confirmed users' server-rendered content while the browser loads their
    // profile, but never reuse confirmation from a different account or an API failure.
    const confirmed =
        profileStatus === 'ready'
            ? Boolean(user?.username?.trim())
            : profileStatus !== 'error' &&
              confirmedAccountId !== null &&
              confirmedAccountId === sessionId;
    const requiresConfirmation =
        !allowlisted && status === 'authenticated' && profileStatus === 'ready' && !confirmed;
    const search = searchParams.toString();

    useEffect(() => {
        if (requiresConfirmation) {
            const destination = `${pathname}${search ? `?${search}` : ''}`;
            router.replace(buildProfileConfirmationPath(destination, locale));
        }
    }, [requiresConfirmation, pathname, search, locale, router]);

    if (allowlisted || status === 'unauthenticated') return children;

    if (status === 'authenticated' && profileStatus === 'error') {
        return (
            <div
                role="alert"
                className="mx-auto flex min-h-[400px] max-w-lg flex-col justify-center gap-4 p-6"
            >
                <h1 className="text-xl font-semibold">{t('heading')}</h1>
                <p>{t('description')}</p>
                <Button onClick={() => void refetch()}>{t('tryAgain')}</Button>
            </div>
        );
    }

    // Do not mount page content (including submission handlers) before the decision.
    if (status === 'loading' || !confirmed) return <PageLoadingIndicator />;

    return children;
}
