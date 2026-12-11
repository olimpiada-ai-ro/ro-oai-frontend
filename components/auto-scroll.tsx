'use client';

import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { Pause, Play } from 'lucide-react';

import { cn } from '@/lib/utils';

/** How fast a strip moves, in pixels per second: slow enough to read and to click. */
const SPEED = 32;

/** How long a strip waits after a finger leaves it. */
const TOUCH_REST_MS = 3000;

const STILL = '(prefers-reduced-motion: reduce)';

function onMotionChange(notify: () => void) {
    const query = window.matchMedia(STILL);
    query.addEventListener('change', notify);
    return () => query.removeEventListener('change', notify);
}

/** Whether things may move by themselves: not on the server, nor for who asked for less. */
function useMayMove(): boolean {
    return useSyncExternalStore(
        onMotionChange,
        () => !window.matchMedia(STILL).matches,
        () => false,
    );
}

const Paused = createContext<{ paused: boolean; toggle: () => void }>({
    paused: false,
    toggle: () => {},
});

/** Strips that are stopped and started together, by an `AutoScrollToggle`. */
export function AutoScrollGroup({ children }: { children: ReactNode }) {
    const [paused, setPaused] = useState(false);
    const value = useMemo(
        () => ({ paused, toggle: () => setPaused((current) => !current) }),
        [paused],
    );
    return <Paused.Provider value={value}>{children}</Paused.Provider>;
}

/** Stops the group's strips; not there when nothing moves. */
export function AutoScrollToggle({
    pauseLabel,
    playLabel,
    className,
}: {
    pauseLabel: string;
    playLabel: string;
    className?: string;
}) {
    const mayMove = useMayMove();
    const { paused, toggle } = useContext(Paused);
    if (!mayMove) return null;
    const Icon = paused ? Play : Pause;
    const label = paused ? playLabel : pauseLabel;
    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={label}
            title={label}
            className={cn('inline-flex size-11 items-center justify-center', className)}
        >
            <Icon className="size-4" aria-hidden="true" />
        </button>
    );
}

/**
 * A row of cards that moves by itself, for as long as nobody is busy with it. A mouse over
 * it, the keyboard's focus or a finger stops it where it is and turns it into an ordinary
 * row to scroll; left alone, it goes on from there. It comes from the server as that
 * ordinary row, once, and stays one for people who ask for less motion.
 */
export function AutoScrollStrip({
    label,
    reverse = false,
    children,
    className,
    listClassName,
}: {
    /** What the row lists, for assistive technology. */
    label: string;
    /** Moves the other way, so that two rows next to each other do not move as one. */
    reverse?: boolean;
    /** The cards, as list items. */
    children: ReactNode;
    className?: string;
    /** The space between the cards; the same has to follow the last one, as padding. */
    listClassName?: string;
}) {
    const mayMove = useMayMove();
    const { paused } = useContext(Paused);
    const view = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLOListElement>(null);
    // How many more times the cards are drawn, to fill the view while the first leave it.
    const [needed, setNeeded] = useState(0);
    const copies = mayMove ? needed : 0;

    useEffect(() => {
        const viewElement = view.current;
        const listElement = list.current;
        if (!mayMove || !viewElement || !listElement) return;
        const observer = new ResizeObserver(() => {
            const width = listElement.getBoundingClientRect().width;
            setNeeded(width > 0 ? Math.max(1, Math.ceil(viewElement.clientWidth / width)) : 0);
        });
        observer.observe(viewElement);
        observer.observe(listElement);
        return () => observer.disconnect();
    }, [mayMove]);

    useEffect(() => {
        const viewElement = view.current;
        const trackElement = track.current;
        const listElement = list.current;
        if (!viewElement || !trackElement || !listElement) return;

        // The copies repeat what the first list says: nothing in them takes the focus.
        for (const link of trackElement.querySelectorAll<HTMLElement>('[aria-hidden="true"] a')) {
            link.tabIndex = -1;
        }
        if (copies === 0 || paused) return;

        const forward = getComputedStyle(viewElement).direction === 'rtl' ? -1 : 1;
        const length = listElement.getBoundingClientRect().width;
        const duration = (length / SPEED) * 1000;
        const busy = new Set<'mouse' | 'focus' | 'touch'>();
        let animation: Animation | null = null;
        let rest: ReturnType<typeof setTimeout> | undefined;

        /** How far the row has moved, from 0 to its own length. */
        const position = () => {
            if (!animation) return Math.abs(viewElement.scrollLeft) % length;
            const share = (Number(animation.currentTime ?? 0) % duration) / duration;
            return (reverse ? 1 - share : share) * length;
        };
        const move = () => {
            if (animation || busy.size > 0) return;
            const share = position() / length;
            viewElement.scrollLeft = 0;
            animation = trackElement.animate(
                [
                    { transform: 'translateX(0)' },
                    { transform: `translateX(${-forward * length}px)` },
                ],
                { duration, iterations: Infinity, direction: reverse ? 'reverse' : 'normal' },
            );
            animation.currentTime = (reverse ? 1 - share : share) * duration;
        };
        const stop = () => {
            if (!animation) return;
            const reached = position();
            animation.cancel();
            animation = null;
            viewElement.scrollLeft = forward * reached;
        };
        const hold = (who: 'mouse' | 'focus' | 'touch') => {
            busy.add(who);
            stop();
        };
        const release = (who: 'mouse' | 'focus' | 'touch') => {
            busy.delete(who);
            move();
        };
        const restAfterTouch = () => {
            clearTimeout(rest);
            rest = setTimeout(() => release('touch'), TOUCH_REST_MS);
        };

        const listeners = new AbortController();
        const on = <Type extends keyof HTMLElementEventMap>(
            type: Type,
            listener: (event: HTMLElementEventMap[Type]) => void,
        ) =>
            viewElement.addEventListener(type, listener, {
                signal: listeners.signal,
                passive: true,
            });
        on('pointerenter', (event) => event.pointerType === 'mouse' && hold('mouse'));
        on('pointerleave', (event) => event.pointerType === 'mouse' && release('mouse'));
        on('focusin', (event) => {
            hold('focus');
            (event.target as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
        on('focusout', (event) => {
            if (!viewElement.contains(event.relatedTarget as Node | null)) release('focus');
        });
        on('touchstart', () => {
            clearTimeout(rest);
            hold('touch');
        });
        on('touchend', restAfterTouch);
        on('touchcancel', restAfterTouch);
        // A flick goes on by itself after the finger is gone.
        on('scroll', () => {
            if (busy.has('touch') && rest !== undefined) restAfterTouch();
        });
        move();

        return () => {
            listeners.abort();
            clearTimeout(rest);
            stop();
        };
    }, [copies, paused, reverse]);

    const listClass = cn('flex w-max shrink-0', listClassName);
    return (
        <div
            ref={view}
            role="group"
            aria-label={label}
            className={cn(
                'overflow-x-auto overscroll-x-contain',
                copies > 0
                    ? '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
                    : 'scrollbar-thin',
                className,
            )}
        >
            <div ref={track} className="flex w-max">
                <ol ref={list} className={listClass}>
                    {children}
                </ol>
                {Array.from({ length: copies }, (_, index) => (
                    <ol key={index} aria-hidden="true" className={listClass}>
                        {children}
                    </ol>
                ))}
            </div>
        </div>
    );
}
