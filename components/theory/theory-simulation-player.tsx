'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Send, Timer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    platformErrorText,
    platformPanel,
    platformPrimaryButton,
    platformSecondaryButton,
} from '@/components/platform-control-styles';
import { PlatformConfirmDialog } from '@/components/platform-controls';
import { TheoryQuestionCard } from '@/components/theory/theory-question';
import {
    answerTheoryQuestion,
    answeredCount,
    clockOffset,
    fetchTheorySession,
    finishTheorySession,
    formatCountdown,
    resumeIndex,
    secondsLeft,
    TheoryError,
    type TheorySession,
} from '@/lib/theory';
import { cn } from '@/lib/utils';

/** Seconds left at which the countdown is read out to screen readers. */
const ANNOUNCE_AT = [600, 300, 60];

/**
 * A timed theory paper (task T-17). Answers are saved as they are picked and can be
 * changed until the paper is handed in or its time ends; nothing says whether an answer
 * is right until then. The clock is the server's: the paper ends there even if this page
 * is closed.
 */
export function TheorySimulationPlayer({
    session,
    onSession,
}: {
    session: TheorySession;
    /** Receives every newer state of the session, the finished one included. */
    onSession: (session: TheorySession) => void;
}) {
    const t = useTranslations('theory');
    const tCommon = useTranslations('common');
    const locale = useLocale();
    const [index, setIndex] = useState(() => resumeIndex(session));
    const [choices, setChoices] = useState<Record<number, number>>({});
    const [saving, setSaving] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [offset, setOffset] = useState<number | null>(null);
    const [remaining, setRemaining] = useState<number | null>(null);
    const [announcement, setAnnouncement] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [finishing, setFinishing] = useState(false);
    const [finishError, setFinishError] = useState<string | null>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const moved = useRef(false);
    const requestCount = useRef(0);
    const latestChoice = useRef(new Map<number, number>());
    const saves = useRef<Promise<void>>(Promise.resolve());
    const expiring = useRef(false);
    const announced = useRef(new Set<number>());

    const total = session.questions.length;
    const question = session.questions[index];
    const chosen = (entry: TheorySession['questions'][number]) =>
        choices[entry.id] ?? entry.chosenOption;
    const answered = session.questions.filter((entry) => chosen(entry) !== null).length;

    // Start from the time the page was rendered with, which shows a moment too much, then
    // measure the server's clock once, halfway through a request's round trip.
    useEffect(() => {
        let cancelled = false;
        const sent = Date.now();
        setOffset((current) => current ?? clockOffset(session.serverTime, sent));
        fetchTheorySession(session.id)
            .then((fresh) => {
                if (cancelled) return;
                const received = Date.now();
                setOffset(clockOffset(fresh.serverTime, (sent + received) / 2));
                if (fresh.finished) onSession(fresh);
            })
            .catch(() => {
                // The first estimate stays: it only shows a little more time.
            });
        return () => {
            cancelled = true;
        };
        // Once, when the paper opens: later states of the session must not restart it.
    }, [session.id]);

    const closeIfOver = useCallback(async () => {
        if (expiring.current) return;
        expiring.current = true;
        try {
            const fresh = await fetchTheorySession(session.id);
            if (fresh.finished) {
                onSession(fresh);
                return;
            }
            setOffset(clockOffset(fresh.serverTime, Date.now()));
        } catch (caught) {
            console.error('[Theory] Closing the simulation failed:', caught);
        } finally {
            expiring.current = false;
        }
    }, [onSession, session.id]);

    useEffect(() => {
        if (offset === null) return;
        const tick = () => {
            const left = secondsLeft(session.endsAt, Date.now(), offset);
            setRemaining(left);
            for (const mark of ANNOUNCE_AT) {
                if (left <= mark && left > mark - 5 && !announced.current.has(mark)) {
                    announced.current.add(mark);
                    setAnnouncement(t('simulation.minutesLeft', { minutes: mark / 60 }));
                }
            }
            if (left === 0) void closeIfOver();
        };
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, [closeIfOver, offset, session.endsAt, t]);

    useEffect(() => {
        if (moved.current) headingRef.current?.focus();
    }, [index]);

    const go = (next: number) => {
        moved.current = true;
        setError(null);
        setIndex(Math.min(total - 1, Math.max(0, next)));
    };

    const forget = (questionId: number, request: number) => {
        // A newer choice for the same question is still on its way: keep showing it.
        if (latestChoice.current.get(questionId) !== request) return;
        setChoices((current) => {
            const rest = { ...current };
            delete rest[questionId];
            return rest;
        });
    };

    // Answers are sent one at a time, in the order they were picked, so every reply holds
    // all the answers before it and a slow reply can never undo a later choice.
    const select = (option: number) => {
        const questionId = question.id;
        const request = ++requestCount.current;
        latestChoice.current.set(questionId, request);
        setChoices((current) => ({ ...current, [questionId]: option }));
        setSaving((count) => count + 1);
        setError(null);
        saves.current = saves.current.then(async () => {
            try {
                onSession(await answerTheoryQuestion(session.id, questionId, option));
                forget(questionId, request);
            } catch (caught) {
                console.error('[Theory] Saving an answer failed:', caught);
                forget(questionId, request);
                const status = caught instanceof TheoryError ? caught.status : 0;
                if (status === 409) {
                    void closeIfOver();
                } else {
                    setError(status === 403 ? t('errors.closed') : t('errors.answer'));
                }
            } finally {
                setSaving((count) => count - 1);
            }
        });
    };

    const handIn = async () => {
        setFinishing(true);
        setFinishError(null);
        try {
            // Answers still on their way are part of the paper.
            await saves.current;
            onSession(await finishTheorySession(session.id));
        } catch (caught) {
            console.error('[Theory] Handing in the simulation failed:', caught);
            setFinishError(t('errors.finish'));
            setFinishing(false);
        }
    };

    const urgent = remaining !== null && remaining <= 300;

    return (
        <div>
            <div className="sticky top-[calc(4rem+2px)] z-20 -mx-4 border-b border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-4 py-3 sm:mx-0 sm:border sm:px-5 lg:top-[calc(4.5rem+2px)]">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <Timer
                            className={cn(
                                'h-5 w-5',
                                urgent
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-[var(--platform-violet)]',
                            )}
                            aria-hidden="true"
                        />
                        <p
                            role="timer"
                            aria-label={t('simulation.timeLeft')}
                            className={cn(
                                'text-xl font-bold tabular-nums',
                                urgent
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-[var(--platform-ink)]',
                            )}
                        >
                            {remaining === null ? '–:––' : formatCountdown(remaining)}
                        </p>
                        <p className="hidden text-sm text-[var(--platform-ink-muted-strong)] sm:block">
                            {t('simulation.timeLeft')}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <p className="text-sm font-semibold tabular-nums text-[var(--platform-ink-muted-strong)]">
                            {t('simulation.answered', { answered, total })}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setFinishError(null);
                                setConfirmOpen(true);
                            }}
                            className={cn(platformPrimaryButton, 'px-3 sm:px-5')}
                        >
                            <Send className="h-4 w-4" aria-hidden="true" />
                            {t('simulation.handIn')}
                        </button>
                    </div>
                </div>
                <p role="status" className="sr-only">
                    {announcement}
                </p>
            </div>

            <nav aria-label={t('simulation.navigator')} className="mt-4">
                <ol className="grid grid-cols-8 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
                    {session.questions.map((entry, position) => {
                        const done = chosen(entry) !== null;
                        return (
                            <li key={entry.id}>
                                <button
                                    type="button"
                                    onClick={() => go(position)}
                                    aria-current={position === index ? 'step' : undefined}
                                    aria-label={t(
                                        done
                                            ? 'simulation.questionAnswered'
                                            : 'simulation.questionOpen',
                                        { number: position + 1 },
                                    )}
                                    className={cn(
                                        'grid h-11 w-full place-items-center border text-sm font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2',
                                        done
                                            ? 'border-[var(--platform-violet)] bg-[var(--platform-violet)] text-white dark:text-[var(--platform-on-accent)]'
                                            : 'border-[var(--platform-line-strong)] bg-[var(--platform-paper)] text-[var(--platform-ink)]',
                                        position === index &&
                                            'outline outline-2 outline-offset-2 outline-[var(--platform-ink)]',
                                    )}
                                >
                                    {position + 1}
                                </button>
                            </li>
                        );
                    })}
                </ol>
            </nav>

            <section className={`${platformPanel} mt-5 p-5 sm:p-7`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h1
                        id="theory-question-heading"
                        ref={headingRef}
                        tabIndex={-1}
                        className="scroll-mt-44 text-sm font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted-strong)] focus:outline-none"
                    >
                        {t('player.questionOf', { number: index + 1, total })}
                    </h1>
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t(`sections.${question.section}`)} ·{' '}
                        {t('points', { count: question.points })}
                    </p>
                </div>
                <div className="mt-4">
                    <TheoryQuestionCard
                        key={question.id}
                        question={question}
                        locale={locale}
                        selected={chosen(question)}
                        onSelect={select}
                        locked={false}
                        headingId="theory-question-heading"
                    />
                </div>
                <p
                    role="status"
                    className="mt-4 flex min-h-5 items-center gap-2 text-sm text-[var(--platform-ink-muted-strong)]"
                >
                    {saving > 0 ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            {t('simulation.saving')}
                        </>
                    ) : chosen(question) !== null && !error ? (
                        t('simulation.saved')
                    ) : (
                        ''
                    )}
                </p>
                {error && (
                    <p role="alert" className={platformErrorText}>
                        {error}
                    </p>
                )}
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--platform-line)] pt-4">
                    <button
                        type="button"
                        onClick={() => go(index - 1)}
                        disabled={index === 0}
                        className={platformSecondaryButton}
                    >
                        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                        {t('simulation.previous')}
                    </button>
                    <button
                        type="button"
                        onClick={() => go(index + 1)}
                        disabled={index === total - 1}
                        className={platformSecondaryButton}
                    >
                        {t('simulation.next')}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </button>
                </div>
            </section>

            <p className="mt-4 max-w-[70ch] text-sm leading-6 text-[var(--platform-ink-muted-strong)]">
                {t('simulation.rules')}
            </p>

            <PlatformConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title={t('simulation.handInTitle')}
                description={
                    answeredCount({
                        questions: session.questions.map((entry) => ({
                            ...entry,
                            chosenOption: chosen(entry),
                        })),
                    }) < total
                        ? t('simulation.handInUnanswered', {
                              count: total - answered,
                          })
                        : t('simulation.handInDescription')
                }
                confirmLabel={t('simulation.handIn')}
                cancelLabel={tCommon('cancel')}
                onConfirm={() => void handIn()}
                pending={finishing}
                error={finishError}
            />
        </div>
    );
}
