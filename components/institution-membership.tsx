'use client';

import { useDirection } from '@radix-ui/react-direction';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useSession } from 'next-auth/react';
import { Building2, Check, Clock3, LogOut } from 'lucide-react';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useGTMTracker } from '@/hooks/use-gtm-tracker';
import { useRouter } from '@/i18n/routing';
import {
    createMembershipRequest,
    fetchApi,
    getMyMembershipRequests,
    leaveInstitution,
} from '@/lib/api';
import { platformSans } from '@/lib/platform-fonts';
import type { MembershipRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { isolated } from '@/lib/text-direction';

type MembershipAction = 'join' | 'leave' | null;

type Membership = {
    /** The visitor's place in the school, once their requests and their school are read. */
    status: 'anonymous' | 'loading' | 'member' | 'pending' | 'none';
    isMember: boolean;
    openJoinDialog: () => void;
    openLeaveDialog: () => void;
};

const MembershipContext = createContext<Membership | null>(null);

const dialogSurface = cn(
    platformSans.className,
    'rounded-none border-[oklch(0.62_0.06_287)] bg-[oklch(0.978_0.014_292)] text-[oklch(0.22_0.055_282)] shadow-[8px_8px_0_oklch(0.79_0.04_289)]',
    'dark:border-[oklch(0.5_0.07_287)] dark:bg-[oklch(0.18_0.038_286)] dark:text-[oklch(0.94_0.016_292)] dark:shadow-[8px_8px_0_oklch(0.34_0.055_287)]',
);

type InstitutionMembershipProps = {
    institutionId: number;
    institutionName: string;
    children: ReactNode;
};

/**
 * Joining and leaving a school, for a signed-in visitor. The school's page is rendered on the
 * server; this part holds what only the browser knows, the visitor's requests and
 * school, for the controls inside it. After a change the page is read again from the server,
 * for its new member count.
 */
export function InstitutionMembership({
    institutionId,
    institutionName,
    children,
}: InstitutionMembershipProps) {
    const t = useTranslations();
    const page = useDirection();
    const router = useRouter();
    const { toast } = useToast();
    const { data: session } = useSession();
    const { trackProfile } = useGTMTracker();

    const [myRequests, setMyRequests] = useState<MembershipRequest[]>([]);
    const [joinDialogOpen, setJoinDialogOpen] = useState(false);
    const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
    const [membershipAction, setMembershipAction] = useState<MembershipAction>(null);
    const [userInstitutionId, setUserInstitutionId] = useState<number | null>(null);
    const [membershipLoadedFor, setMembershipLoadedFor] = useState<string | null>(null);

    const loadUserProfile = useCallback(async () => {
        if (!session?.id) return;

        try {
            const response = await fetchApi(
                `${process.env.NEXT_PUBLIC_API_BASE_URL}/profile/settings`,
            );
            if (response.ok) {
                const data = await response.json();
                setUserInstitutionId(data.institution?.id || null);
            }
        } catch (error) {
            console.error('Failed to load user profile:', error);
        }
    }, [session?.id]);

    const loadMyRequests = useCallback(async () => {
        if (!session?.id) return;

        try {
            const data = await getMyMembershipRequests();
            setMyRequests(data);
        } catch (error) {
            console.error('Failed to load membership requests:', error);
        }
    }, [session?.id]);

    useEffect(() => {
        if (!session?.id) {
            setMyRequests([]);
            setUserInstitutionId(null);
            setMembershipLoadedFor(null);
            return;
        }

        let isCurrent = true;
        setMembershipLoadedFor(null);
        void Promise.allSettled([loadMyRequests(), loadUserProfile()]).then(() => {
            if (isCurrent) setMembershipLoadedFor(session.id || null);
        });

        return () => {
            isCurrent = false;
        };
    }, [loadMyRequests, loadUserProfile, session?.id]);

    const handleConfirmRequest = async () => {
        if (membershipAction) return;

        setMembershipAction('join');
        try {
            const response = await createMembershipRequest(institutionId);

            if (response.status === 'APPROVED') {
                toast({
                    title: t('institutions.requestApproved'),
                    description: t('institutions.requestApprovedDescription'),
                });
                setUserInstitutionId(institutionId);
                await loadUserProfile();
                router.refresh();
                trackProfile('institution_membership', {
                    actionType: 'join',
                    institutionId,
                    institutionName,
                    autoApproved: true,
                });
            } else {
                toast({
                    title: t('institutions.requestSent'),
                    description: t('institutions.requestSentDescription'),
                });
                await loadMyRequests();
                trackProfile('institution_membership', {
                    actionType: 'request',
                    institutionId,
                    institutionName,
                    autoApproved: false,
                });
            }

            setJoinDialogOpen(false);
        } catch (error) {
            toast({
                title: t('institutions.requestError'),
                description:
                    error instanceof Error
                        ? error.message
                        : t('institutions.requestErrorDescription'),
                variant: 'destructive',
            });
        } finally {
            setMembershipAction(null);
        }
    };

    const handleLeaveInstitution = async () => {
        if (membershipAction) return;

        setMembershipAction('leave');
        try {
            await leaveInstitution();
            toast({
                title: t('institutions.leftInstitution'),
                description: t('institutions.leftInstitutionDescription'),
            });
            setUserInstitutionId(null);
            setLeaveDialogOpen(false);
            await loadUserProfile();
            trackProfile('institution_membership', {
                actionType: 'leave',
                institutionId,
                institutionName,
            });
            router.refresh();
        } catch (error) {
            toast({
                title: t('institutions.leaveError'),
                description:
                    error instanceof Error
                        ? error.message
                        : t('institutions.leaveErrorDescription'),
                variant: 'destructive',
            });
        } finally {
            setMembershipAction(null);
        }
    };

    const isMember = userInstitutionId === institutionId;
    const pendingRequest = myRequests.some(
        (request) => request.institution.id === institutionId && request.status === 'PENDING',
    );
    const membership: Membership = {
        status: !session?.id
            ? 'anonymous'
            : membershipLoadedFor !== session.id
              ? 'loading'
              : isMember
                ? 'member'
                : pendingRequest
                  ? 'pending'
                  : 'none',
        isMember,
        openJoinDialog: () => setJoinDialogOpen(true),
        openLeaveDialog: () => setLeaveDialogOpen(true),
    };

    return (
        <MembershipContext.Provider value={membership}>
            {children}

            <AlertDialog open={joinDialogOpen} onOpenChange={setJoinDialogOpen}>
                <AlertDialogContent className={dialogSurface}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-xl tracking-[-0.025em]">
                            {t('institutions.requestDialog.title')}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-[oklch(0.46_0.044_282)] dark:text-[oklch(0.73_0.034_290)]">
                            {t('institutions.requestDialog.description', {
                                institution: isolated(institutionName, page),
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel
                            className="min-h-11 rounded-none border-[oklch(0.62_0.06_287)] bg-transparent"
                            disabled={membershipAction === 'join'}
                        >
                            {t('common.cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="min-h-11 rounded-none bg-[oklch(0.43_0.235_291)] text-white hover:bg-[oklch(0.36_0.22_291)] dark:bg-[oklch(0.72_0.19_292)] dark:text-[oklch(0.2_0.045_282)]"
                            disabled={membershipAction === 'join'}
                            onClick={(event) => {
                                event.preventDefault();
                                void handleConfirmRequest();
                            }}
                        >
                            {membershipAction === 'join'
                                ? t('institutions.submitting')
                                : t('institutions.requestDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
                <AlertDialogContent className={dialogSurface}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-xl tracking-[-0.025em]">
                            {t('institutions.leaveInstitutionConfirmTitle')}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-[oklch(0.46_0.044_282)] dark:text-[oklch(0.73_0.034_290)]">
                            {t('institutions.leaveInstitutionConfirmDescription', {
                                name: isolated(institutionName, page),
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel
                            className="min-h-11 rounded-none border-[oklch(0.62_0.06_287)] bg-transparent"
                            disabled={membershipAction === 'leave'}
                        >
                            {t('common.cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="min-h-11 rounded-none bg-[oklch(0.56_0.2_30)] text-white hover:bg-[oklch(0.48_0.2_30)]"
                            disabled={membershipAction === 'leave'}
                            onClick={(event) => {
                                event.preventDefault();
                                void handleLeaveInstitution();
                            }}
                        >
                            {membershipAction === 'leave'
                                ? t('common.loading')
                                : t('institutions.leaveInstitution')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </MembershipContext.Provider>
    );
}

/** The button to join or leave the school, for the page's header. */
export function InstitutionMembershipControl() {
    const t = useTranslations();
    const membership = useContext(MembershipContext);

    if (!membership || membership.status === 'anonymous') return null;

    if (membership.status === 'loading') {
        return (
            <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-5"
                disabled
            >
                <Clock3
                    className="me-2 h-4 w-4 animate-pulse motion-reduce:animate-none"
                    aria-hidden="true"
                />
                {t('common.loading')}
            </Button>
        );
    }

    if (membership.status === 'member') {
        return (
            <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-none border-[var(--platform-coral)] bg-[var(--platform-paper)] px-5 text-[var(--platform-ink)] hover:bg-[color-mix(in_oklch,var(--platform-coral)_14%,var(--platform-paper))]"
                onClick={membership.openLeaveDialog}
            >
                <LogOut className="me-2 h-4 w-4" aria-hidden="true" />
                {t('institutions.leaveInstitution')}
            </Button>
        );
    }

    if (membership.status === 'pending') {
        return (
            <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] px-5"
                disabled
            >
                <Clock3 className="me-2 h-4 w-4" aria-hidden="true" />
                {t('institutions.requestPending')}
            </Button>
        );
    }

    return (
        <Button
            type="button"
            className="min-h-11 rounded-none bg-[var(--platform-violet)] px-5 text-white hover:bg-[var(--platform-violet-strong)] dark:text-[var(--platform-on-accent)]"
            onClick={membership.openJoinDialog}
        >
            <Building2 className="me-2 h-4 w-4" aria-hidden="true" />
            {t('institutions.requestToJoin')}
        </Button>
    );
}

/** "Already a member", beside the school's other badges. */
export function InstitutionMemberBadge() {
    const t = useTranslations();
    const membership = useContext(MembershipContext);

    if (!membership?.isMember) return null;

    return (
        <span className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-violet)] bg-[var(--platform-paper-strong)] px-4 text-sm font-semibold text-[var(--platform-violet)]">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t('institutions.alreadyMember')}
        </span>
    );
}
