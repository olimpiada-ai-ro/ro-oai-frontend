'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useCallback, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

import { normalizeHeaderPath } from '@/components/header-navigation';
import { LiveDot } from '@/components/live/live-dot';
import { LiveTimeLeft } from '@/components/live/live-time-left';
import { useCompetitionData } from '@/components/competition-data-provider';
import { useLiveCompetitions } from '@/hooks/use-live-competitions';
import { Link, usePathname } from '@/i18n/routing';
import { AnalyticsEvents } from '@/lib/analytics/events';
import { trackEventLater } from '@/lib/analytics/later';
import {
    isLiveNoticeHiddenOn,
    LIVE_NOTICE_DISMISSAL_MAX_AGE_SECONDS,
    LIVE_NOTICE_DISMISSED_COOKIE,
    pickLiveNotice,
    serializeDismissedCompetitionIds,
} from '@/lib/live-competitions';
import type { LiveNoticeLabels } from '@/lib/live-notice-labels';
import { platformSans } from '@/lib/platform-fonts';
import { textDirection } from '@/lib/text-direction';
import { cn } from '@/lib/utils';

type LiveCompetitionNoticeProps = {
    labels: LiveNoticeLabels;
    /** The competitions the reader already closed the notice for, read from their cookie. */
    initialDismissedIds: number[];
};

/** Written as a code point: the character is easy to mistake for a full stop. */
const MIDDLE_DOT = String.fromCharCode(0xb7);

function rememberDismissal(ids: number[]) {
    try {
        const secure = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${LIVE_NOTICE_DISMISSED_COOKIE}=${serializeDismissedCompetitionIds(ids)}; Path=/; Max-Age=${LIVE_NOTICE_DISMISSAL_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
    } catch {
        // Without cookies the notice is closed for this visit only.
    }
}

function track(section: string, from: string, to: string) {
    try {
        void trackEventLater({
            name: AnalyticsEvents.NAVIGATION_CLICK,
            properties: { from, to, section },
        });
    } catch (error) {
        console.error('[Analytics] Failed to track the live notice:', error);
    }
}

/**
 * One line under the header, on every page, that says a competition runs now: its name,
 * the time left and the way in. It names the competition that closes first and counts
 * the others. The reader can close it; it returns only when another competition starts.
 * The competitions pages show the same competitions themselves, so it stays away there.
 */
export function LiveCompetitionNotice({ labels, initialDismissedIds }: LiveCompetitionNoticeProps) {
    const pathname = usePathname();
    const page = useDirection();
    const { serverNow, testAccess } = useCompetitionData();
    const { live } = useLiveCompetitions();
    const [dismissedIds, setDismissedIds] = useState(initialDismissedIds);

    const routePath = normalizeHeaderPath(pathname);
    const notice = pickLiveNotice(live, dismissedIds);

    const dismiss = useCallback(() => {
        // Closing it covers everything that runs now: the next one in line must not take
        // the place of the one the reader has just closed.
        const ids = [...new Set([...dismissedIds, ...live.map(({ id }) => id)])];
        setDismissedIds(ids);
        rememberDismissal(ids);
        if (!testAccess) track('live_notice_dismiss', routePath, routePath);
    }, [dismissedIds, live, routePath, testAccess]);

    if (!notice || !serverNow || isLiveNoticeHiddenOn(routePath)) return null;

    const { competition, others } = notice;
    const href = `/competitions/${competition.id}`;

    return (
        <aside
            aria-label={labels.region}
            data-live-notice=""
            className={cn(
                'live-notice border-b border-[var(--header-line)] bg-[var(--header-surface-strong)] text-[var(--header-ink)]',
                platformSans.variable,
                platformSans.className,
            )}
        >
            <div className="mx-auto flex max-w-[90rem] items-stretch gap-1 ps-3 pe-1 sm:ps-5 sm:pe-3 lg:ps-6 lg:pe-4">
                <Link
                    href={href}
                    onClick={testAccess ? undefined : () => track('live_notice', routePath, href)}
                    className="group grid min-h-12 min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-2.5 gap-y-0.5 rounded-sm py-2 outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-[var(--header-focus)] sm:flex sm:min-h-11 sm:gap-x-4 sm:py-1.5"
                >
                    {/* A phone has two short lines: the name, then the mark and the time left. */}
                    <LiveDot pulse className="sm:hidden" />
                    <span className="flex min-w-0 items-center gap-1.5 sm:order-2">
                        <span
                            dir={textDirection(competition.name, page)}
                            className="min-w-0 truncate text-sm font-semibold leading-5 text-[var(--header-ink)] underline-offset-4 group-hover:underline"
                        >
                            {competition.name}
                        </span>
                        <ArrowRight
                            className="h-3.5 w-3.5 shrink-0 text-[var(--header-ink-muted)] rtl:rotate-180 md:hidden"
                            aria-hidden="true"
                        />
                    </span>
                    <span className="col-start-2 flex min-w-0 items-center gap-x-1.5 text-xs font-medium leading-4 text-[var(--header-ink-muted)] sm:order-1 sm:shrink-0 sm:gap-x-2">
                        <LiveDot pulse className="hidden sm:inline-flex" />
                        <span className="shrink-0 font-semibold text-[var(--header-ink-muted-strong)] sm:text-[0.6875rem] sm:font-bold sm:uppercase sm:leading-none sm:tracking-[0.12em] sm:text-[var(--header-ink)]">
                            {labels.badge}
                        </span>
                        <span className="sm:hidden" aria-hidden="true">
                            {MIDDLE_DOT}
                        </span>
                        <LiveTimeLeft
                            endTime={competition.endTime}
                            serverNow={serverNow}
                            endsLabel={labels.ends}
                            className="truncate sm:hidden"
                            closingSoonClassName="font-semibold text-[var(--header-ink)]"
                        />
                    </span>
                    <LiveTimeLeft
                        endTime={competition.endTime}
                        serverNow={serverNow}
                        endsLabel={labels.ends}
                        className="hidden shrink-0 text-xs font-medium text-[var(--header-ink-muted)] sm:order-3 sm:inline"
                        closingSoonClassName="font-semibold text-[var(--header-ink)]"
                    />
                    <span className="ms-auto hidden shrink-0 items-center gap-2 rounded-[var(--header-radius)] bg-[var(--header-selected)] px-3 py-1.5 text-xs font-bold leading-none text-[var(--header-selected-ink)] transition-transform duration-150 group-hover:-translate-y-px motion-reduce:transition-none sm:order-4 md:inline-flex">
                        {testAccess || competition.joined ? labels.continue : labels.join}
                        <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                    </span>
                </Link>

                {others > 0 ? (
                    <Link
                        href="/competitions"
                        onClick={
                            testAccess
                                ? undefined
                                : () => track('live_notice_more', routePath, '/competitions')
                        }
                        aria-label={`${labels.viewAll} (+${others})`}
                        title={labels.viewAll}
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center rounded-sm px-2 font-mono text-xs font-bold tabular-nums text-[var(--header-ink-muted-strong)] underline-offset-4 hover:text-[var(--header-accent-strong)] hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-[var(--header-focus)]"
                    >
                        <bdi dir="ltr">+{others}</bdi>
                    </Link>
                ) : null}

                <button
                    type="button"
                    onClick={dismiss}
                    aria-label={labels.close}
                    title={labels.close}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center rounded-sm text-[var(--header-ink-muted)] transition-colors duration-150 hover:bg-[var(--header-surface)] hover:text-[var(--header-ink)] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-[var(--header-focus)]"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>
        </aside>
    );
}
