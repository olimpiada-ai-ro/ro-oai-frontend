'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

const fallbackIcon = '/achievements/champion.svg';

/** The adjacent achievement name supplies the accessible label, even if a custom icon fails. */
export function AchievementIcon({ src, className }: { src?: string; className: string }) {
    const [failedSrc, setFailedSrc] = useState<string>();
    const url = src?.trim();
    const icon = url && url !== failedSrc ? url : fallbackIcon;

    return (
        <img
            src={icon}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={cn(
                'block object-contain drop-shadow-[0_2px_2px_rgba(16,14,42,0.16)] dark:drop-shadow-[0_0_1px_rgba(245,242,255,0.55)]',
                className,
            )}
            onError={icon === fallbackIcon ? undefined : () => setFailedSrc(icon)}
        />
    );
}
