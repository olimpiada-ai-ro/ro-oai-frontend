'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';

import {
    editorialReadKey,
    markEditorialRead,
    type EditorialReadTarget,
} from '@/lib/editorial-reads';

/** How long an editorial must be on screen to count as read. */
export const EDITORIAL_READ_DWELL_MS = 15_000;

/**
 * Counts an editorial as read (task T-20) once a signed-in student has had it on screen
 * for {@link EDITORIAL_READ_DWELL_MS}, in one or several stretches; once per tab session.
 */
export function EditorialReadTracker({
    target,
    children,
    disabled = false,
    dwellMs = EDITORIAL_READ_DWELL_MS,
}: {
    target: EditorialReadTarget;
    children: ReactNode;
    disabled?: boolean;
    dwellMs?: number;
}) {
    const { status } = useSession();
    const ref = useRef<HTMLDivElement>(null);
    const key = editorialReadKey(target);
    const targetRef = useRef(target);
    targetRef.current = target;

    useEffect(() => {
        const element = ref.current;
        if (disabled || status !== 'authenticated' || !element) return;
        const storageKey = `editorial-read:${key}`;
        if (readStored(storageKey)) return;

        let shown = 0;
        let since: number | null = null;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let done = false;

        const fire = () => {
            if (done) return;
            done = true;
            writeStored(storageKey);
            void markEditorialRead(targetRef.current);
        };
        const start = () => {
            if (done || since !== null) return;
            since = Date.now();
            timer = setTimeout(fire, Math.max(0, dwellMs - shown));
        };
        const stop = () => {
            if (since === null) return;
            shown += Date.now() - since;
            since = null;
            if (timer) clearTimeout(timer);
            timer = null;
        };

        if (typeof IntersectionObserver === 'undefined') {
            start();
            return stop;
        }
        const observer = new IntersectionObserver((entries) => {
            const visible = entries.some((entry) => entry.isIntersecting);
            if (visible && document.visibilityState === 'visible') start();
            else stop();
        });
        observer.observe(element);
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') stop();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
            stop();
        };
    }, [disabled, status, key, dwellMs]);

    return <div ref={ref}>{children}</div>;
}

function readStored(key: string): boolean {
    try {
        return window.sessionStorage.getItem(key) !== null;
    } catch {
        return false;
    }
}

function writeStored(key: string) {
    try {
        window.sessionStorage.setItem(key, '1');
    } catch {
        // Private mode: the backend counts each editorial once anyway.
    }
}
