'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { saveLocale } from '@/lib/i18n-config';
import { calendarDate, competitionPath, currentRound, rounds, type Language } from './schedule';
import { createWorkshop } from './workshop';

const RoundContext = createContext<(ReturnType<typeof currentRound> & { locale: Language }) | null>(
    null,
);

function useRound() {
    const round = useContext(RoundContext);
    if (!round) throw new Error('Missing Winter-Warmup round');
    return round;
}

export function LiveRound({
    locale,
    initialTime,
    children,
}: {
    locale: Language;
    initialTime: number;
    children: ReactNode;
}) {
    const [round, setRound] = useState(() => currentRound(initialTime));

    // Only the clock ticks every second. Update the links and scene at the boundary,
    // including after the browser has suspended this tab.
    useEffect(() => {
        let timeout: number;
        function sync() {
            window.clearTimeout(timeout);
            const now = Date.now();
            const next = currentRound(now);
            setRound((previous) => (previous.deadline === next.deadline ? previous : next));
            if (next.deadline !== null) {
                timeout = window.setTimeout(sync, Math.min(next.deadline - now, 2_000_000_000));
            }
        }
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => {
            window.clearTimeout(timeout);
            document.removeEventListener('visibilitychange', sync);
        };
    }, []);

    return <RoundContext.Provider value={{ ...round, locale }}>{children}</RoundContext.Provider>;
}

export function RoundLink({ className, children }: { className: string; children: ReactNode }) {
    const { phase, locale, index } = useRound();
    if (phase === 'finished') {
        return (
            <a className={className} href={`/${locale}/competitions`}>
                {locale === 'ro' ? 'Competiții' : 'Competitions'}
            </a>
        );
    }
    return (
        <a className={className} href={competitionPath(locale, index)}>
            {children}
        </a>
    );
}

/** Once a round closes, the useful second action is its final leaderboard. */
export function RoundAction({ index, calendar }: { index: number; calendar: string }) {
    const { locale, index: current, phase } = useRound();
    const ro = locale === 'ro';
    if (phase === 'finished' || index < current) {
        return (
            <a className="calendar-link" href={`${competitionPath(locale, index)}?tab=final`}>
                {ro ? 'Clasament final' : 'Final standings'}
            </a>
        );
    }

    return (
        <a
            className="calendar-link"
            download={`onia-winter-warmup-${ro ? 'runda' : 'round'}-${index + 1}.ics`}
            href={calendar}
        >
            {ro ? 'Adaugă în calendar' : 'Add to calendar'}
        </a>
    );
}

export function LanguageSwitch({ locale }: { locale: Language }) {
    const target = locale === 'ro' ? 'en' : 'ro';
    return (
        <a
            className="language"
            href={`/${target}/winter-warmup`}
            hrefLang={target}
            aria-label={target === 'en' ? 'Switch to English' : 'Schimbă în română'}
            lang={target}
            onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                saveLocale(target);
                event.currentTarget.search = window.location.search;
                event.currentTarget.hash = window.location.hash;
            }}
        >
            {target.toUpperCase()}
        </a>
    );
}

function Countdown({
    deadline,
    label,
    units,
}: {
    deadline: number;
    label: string;
    units: string[];
}) {
    const [now, setNow] = useState<number | null>(null);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        tick();
        const timer = window.setInterval(tick, 1000);
        document.addEventListener('visibilitychange', tick);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [deadline]);

    const seconds = Math.max(0, Math.ceil((deadline - (now ?? deadline)) / 1000));
    const values = [
        Math.floor(seconds / 86400),
        Math.floor(seconds / 3600) % 24,
        Math.floor(seconds / 60) % 60,
        seconds % 60,
    ];
    return (
        <div
            className="countdown"
            role="timer"
            aria-label={label}
            style={{ visibility: now === null ? 'hidden' : undefined }}
        >
            <span className="count-label">{label}</span>
            <div className="clock">
                {values.map((value, i) => (
                    <span key={units[i]}>
                        <b>{String(value).padStart(2, '0')}</b>
                        <small>{units[i]}</small>
                    </span>
                ))}
            </div>
        </div>
    );
}

export function RoundStatus() {
    const { phase, index, deadline, locale } = useRound();
    const ro = locale === 'ro';
    const upcoming = phase === 'upcoming';
    const round = rounds[index];
    const end = calendarDate(locale).format(round.end - 1);
    const prefix = upcoming ? (ro ? 'Urmează runda' : 'Up next · Round') : ro ? 'Runda' : 'Round';
    return (
        <div className="active-round">
            <i className="pixel active-pixel" aria-hidden="true" />
            <div>
                {deadline === null ? (
                    <>
                        <p className="kicker">
                            {ro ? 'Ediția 2026 s-a încheiat' : 'The 2026 edition has ended'}
                        </p>
                        <p>
                            {ro
                                ? 'Vezi rundele și clasamentele pe MLCompete.'
                                : 'Explore the rounds and standings on MLCompete.'}
                        </p>
                    </>
                ) : (
                    <>
                        <p className="kicker">
                            {prefix} {index + 1} · {round[locale]}
                        </p>
                        <p>
                            {upcoming
                                ? ro
                                    ? 'Începe luni, 7 decembrie, la 00:00, ora României.'
                                    : 'Starts Monday 7 December at 00:00 (UTC+2).'
                                : ro
                                  ? `Se încheie duminică, ${end}, la 23:59, ora României.`
                                  : `Ends Sunday ${end} at 23:59 (UTC+2).`}
                        </p>
                        <Countdown
                            deadline={deadline}
                            label={
                                upcoming
                                    ? ro
                                        ? 'Începe peste'
                                        : 'Starts in'
                                    : ro
                                      ? 'Timp rămas'
                                      : 'Time left'
                            }
                            units={
                                ro ? ['zile', 'ore', 'min', 'sec'] : ['days', 'hrs', 'min', 'sec']
                            }
                        />
                    </>
                )}
            </div>
        </div>
    );
}

export function Scenery() {
    const { index } = useRound();
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const element = canvas.current;
        const world = element?.parentElement;
        const hero = document.getElementById('sus');
        if (!element || !world || !hero) return;
        const workshop = createWorkshop(element, index);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const panels = Array.from(document.querySelectorAll<HTMLElement>('.round-panel'));
        const tabs = Array.from(document.querySelectorAll<HTMLAnchorElement>('.round-tabs a'));
        let frame = 0;
        let selected = -1;
        const update = () => {
            frame = 0;
            const height = window.innerHeight;
            const details = hero.getBoundingClientRect().bottom < height * 0.56;
            const centre = height * 0.46;
            const bounds = panels.map((panel) => panel.getBoundingClientRect());
            world.toggleAttribute('data-details', details);
            if (!reduced.matches) {
                const shift = Math.sin(window.scrollY * 0.0012) * Math.min(19, height * 0.021);
                world.style.setProperty('--world-y', shift.toFixed(1) + 'px');
                bounds.forEach((box, i) => {
                    if (box.bottom < 0 || box.top > height) return;
                    const phase = (box.top + box.height / 2 - centre) / ((height + box.height) / 2);
                    panels[i].style.setProperty('--photo-y', (-phase * 42).toFixed(1) + 'px');
                    panels[i].style.setProperty('--copy-y', (-phase * 12).toFixed(1) + 'px');
                });
            }
            const visible = bounds.findIndex((box) => box.top <= centre && box.bottom >= centre);
            // Keep the last scene in the gaps between cards.
            const scene = !details ? index : visible >= 0 ? visible : selected;
            if (scene === selected) return;
            selected = scene;
            workshop?.setScene(scene);
            panels.forEach((panel, i) => {
                panel.toggleAttribute('data-scene-current', i === scene);
                if (i === scene) tabs[i].setAttribute('aria-current', 'location');
                else tabs[i].removeAttribute('aria-current');
            });
        };
        function scheduleUpdate() {
            if (!frame) frame = requestAnimationFrame(update);
        }
        update();
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', scheduleUpdate);
        reduced.addEventListener('change', scheduleUpdate);
        return () => {
            if (frame) cancelAnimationFrame(frame);
            window.removeEventListener('scroll', scheduleUpdate);
            window.removeEventListener('resize', scheduleUpdate);
            reduced.removeEventListener('change', scheduleUpdate);
            workshop?.dispose();
        };
    }, [index]);

    return (
        <div className="page-world" aria-hidden="true">
            <canvas id="workshop" ref={canvas} width="520" height="268" />
        </div>
    );
}
