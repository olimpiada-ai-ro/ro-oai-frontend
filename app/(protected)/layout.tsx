import { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { headers } from 'next/headers';
import {
    ProtectedDataProvider,
    type CompetitionData,
} from '@/components/competition-data-provider';
import { getCurrentCompetitionState } from '@/lib/current-competition';
import { getRunningCompetitions, toLiveCompetition } from '@/lib/live-competitions-server';
import { ProfileConfirmationGuard } from '@/components/profile-confirmation-guard';
import * as Sentry from '@sentry/nextjs';
import {
    buildLocalePath,
    buildProfileConfirmationPath,
    getProtectedRouteContext,
    isCompetitionRestrictedRoute,
    isProfileConfirmationRoute,
    isProtectedGateAllowlisted,
} from '@/lib/protected-routing';

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
    const headersList = await headers();
    const headerUrl = headersList.get('x-url') || '';
    const { locale: currentLocale, routePath } = getProtectedRouteContext(headerUrl);

    // Check session first - this is fast and doesn't require API call
    const session = await getSession();

    if (session) {
        Sentry.setUser({
            id: session.id,
            email: session.user?.email || undefined,
        });
    }

    const renderProtectedContent = (value: CompetitionData) => (
        <ProtectedDataProvider value={value}>
            <ProfileConfirmationGuard
                confirmedAccountId={
                    value.authenticated && value.isProfileConfirmed && !value.unavailable
                        ? (session?.id ?? null)
                        : null
                }
            >
                {children}
            </ProfileConfirmationGuard>
        </ProtectedDataProvider>
    );

    // For unauthenticated users on confirm page, redirect to login immediately
    const isOnConfirmPage = isProfileConfirmationRoute(routePath);
    if (!session && isOnConfirmPage) {
        redirect(buildLocalePath('/login', currentLocale));
    }

    let contextValue: CompetitionData = {
        isAnyCompetitionOngoing: false,
        isProfileConfirmed: false,
        participantName: null,
        avatar: null,
        username: null,
        unavailable: false,
        authenticated: false,
    };

    if (isProtectedGateAllowlisted(routePath)) {
        return renderProtectedContent(contextValue);
    }

    // The running competitions feed the header and the notice under it on every page.
    // They load beside the state, so a page waits for the slower of the two, not for both.
    const [data, running] = await Promise.all([
        getCurrentCompetitionState(),
        getRunningCompetitions(),
    ]);

    // Keep public pages available when competition state cannot be loaded. The client
    // gate independently verifies signed-in users through the profile API.
    if (data.unavailable) {
        return renderProtectedContent({ ...data, authenticated: !!session });
    }

    // Competition mode keeps everyone to the configured rounds, so the usual running
    // competition shortcuts are hidden while it is enabled.
    const liveCompetitions = data.isAnyCompetitionOngoing
        ? []
        : running.competitions.map((competition) => toLiveCompetition(competition, currentLocale));
    const serverNow = new Date().toISOString();

    // Profile confirmation gating - do this check early before rendering anything
    if (session) {
        if (isOnConfirmPage) {
            // If already confirmed, don't allow access to confirm page
            if (data.isProfileConfirmed) {
                redirect(buildLocalePath('/', currentLocale));
            }
        } else {
            // For any other protected route, require profile confirmation, then return
            // the student to the page they were on.
            if (!data.isProfileConfirmed) {
                redirect(buildProfileConfirmationPath(headerUrl, currentLocale));
            }
        }
    }

    // Competition mode closes practice for everyone, including visitors. The
    // competitions page explains the restriction and lists the configured rounds.
    if (data.isAnyCompetitionOngoing) {
        if (isCompetitionRestrictedRoute(routePath)) {
            redirect(buildLocalePath('/competitions', currentLocale));
        }
    }

    // If no competition or checks pass, render the protected area
    return renderProtectedContent({
        ...data,
        authenticated: !!session,
        identityAccountId: session?.id ?? null,
        liveCompetitions,
        serverNow,
    });
}
