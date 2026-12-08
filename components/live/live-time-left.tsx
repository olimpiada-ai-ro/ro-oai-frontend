'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

import { useServerClock } from '@/hooks/use-live-competitions';
import { formatTimeLeft, getTimeLeft } from '@/lib/live-competitions';
import { cn } from '@/lib/utils';

type LiveTimeLeftProps = {
    endTime: string;
    /** The server's clock when the page was rendered. */
    serverNow: string;
    /** "Ends", in the reader's language; the relative time follows it. */
    endsLabel: string;
    className?: string;
    /** Added once less than a day is left. */
    closingSoonClassName?: string;
};

/**
 * "Ends in 5 days", kept current while the page stays open. The exact end is in the
 * element's `dateTime` and in its tooltip.
 */
export function LiveTimeLeft({
    endTime,
    serverNow,
    endsLabel,
    className,
    closingSoonClassName,
}: LiveTimeLeftProps) {
    const locale = useLocale();
    const now = useServerClock(serverNow);
    const left = getTimeLeft(endTime, now);
    const relative = formatTimeLeft(locale, endTime, now);
    // The exact end is written in the reader's own time zone, which only the browser
    // knows: it is added after the page has loaded.
    const [exact, setExact] = useState<string | undefined>(undefined);

    useEffect(() => {
        try {
            setExact(
                new Intl.DateTimeFormat(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                }).format(new Date(endTime)),
            );
        } catch {
            setExact(undefined);
        }
    }, [endTime, locale]);

    if (!left || !relative) return null;

    return (
        <time
            dateTime={endTime}
            title={exact}
            className={cn(className, left.closingSoon && closingSoonClassName)}
            data-closing-soon={left.closingSoon ? '' : undefined}
            // The server and the browser may format the same moment a little differently.
            suppressHydrationWarning
        >
            {endsLabel} {relative}
        </time>
    );
}
