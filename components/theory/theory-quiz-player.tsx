'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    platformErrorText,
    platformPanel,
    platformPrimaryButton,
} from '@/components/platform-control-styles';
import {
    optionLetter,
    TheoryExplanation,
    TheoryQuestionCard,
} from '@/components/theory/theory-question';
import {
    answerTheoryQuestion,
    fetchTheorySession,
    localizeQuestion,
    resumeIndex,
    TheoryError,
    type TheorySession,
} from '@/lib/theory';
import { cn } from '@/lib/utils';

/**
 * The daily quiz and the review of mistakes (task T-17): one question at a time. The
 * student picks an option and confirms it; the answer is final and its explanation
 * follows at once.
 */
export function TheoryQuizPlayer({
    session,
    onSession,
    onShowResults,
}: {
    session: TheorySession;
    onSession: (session: TheorySession) => void;
    onShowResults: () => void;
}) {
    const t = useTranslations('theory');
    const locale = useLocale();
    const [index, setIndex] = useState(() => resumeIndex(session));
    const [draft, setDraft] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const feedbackRef = useRef<HTMLDivElement>(null);
    const moved = useRef(false);

    const total = session.questions.length;
    const question = session.questions[index];
    const answered = question.chosenOption !== null;
    const allAnswered = session.questions.every((entry) => entry.chosenOption !== null);
    const explanation = answered ? localizeQuestion(question, locale).explanation : null;

    useEffect(() => {
        // Not on the first render: the page's own heading is read first.
        if (moved.current) headingRef.current?.focus();
    }, [index]);

    const check = async () => {
        if (draft === null || saving) return;
        setSaving(true);
        setError(null);
        try {
            onSession(await answerTheoryQuestion(session.id, question.id, draft));
            setDraft(null);
            requestAnimationFrame(() => feedbackRef.current?.focus());
        } catch (caught) {
            console.error('[Theory] Saving an answer failed:', caught);
            const status = caught instanceof TheoryError ? caught.status : 0;
            if (status === 409) {
                // Answered in another tab, or the session ended: show what the server has.
                try {
                    onSession(await fetchTheorySession(session.id));
                    setDraft(null);
                } catch {
                    setError(t('errors.answer'));
                }
            } else {
                setError(status === 403 ? t('errors.closed') : t('errors.answer'));
            }
        } finally {
            setSaving(false);
        }
    };

    const next = () => {
        const upcoming = session.questions.findIndex(
            (entry, position) => position > index && entry.chosenOption === null,
        );
        moved.current = true;
        setError(null);
        setDraft(null);
        setIndex(upcoming === -1 ? resumeIndex(session) : upcoming);
    };

    return (
        <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                {t(`kinds.${session.kind}`)}
            </p>
            <ol className="mt-3 flex gap-2" aria-label={t('player.progress')}>
                {session.questions.map((entry, position) => {
                    const state =
                        entry.chosenOption === null
                            ? position === index
                                ? 'current'
                                : 'upcoming'
                            : entry.correct
                              ? 'correct'
                              : 'wrong';
                    return (
                        <li
                            key={entry.id}
                            aria-current={position === index ? 'step' : undefined}
                            className={cn(
                                'grid h-8 flex-1 place-items-center border text-xs font-bold',
                                state === 'correct' &&
                                    'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950',
                                state === 'wrong' &&
                                    'border-red-700 bg-red-700 text-white dark:border-red-400 dark:bg-red-400 dark:text-red-950',
                                state === 'current' &&
                                    'border-2 border-[var(--platform-violet)] text-[var(--platform-ink)]',
                                state === 'upcoming' &&
                                    'border-[var(--platform-line-strong)] text-[var(--platform-ink-muted)]',
                                position === index &&
                                    state !== 'current' &&
                                    'outline outline-2 outline-offset-2 outline-[var(--platform-violet)]',
                            )}
                        >
                            <span aria-hidden="true">
                                {state === 'correct' ? (
                                    <Check className="h-4 w-4" />
                                ) : state === 'wrong' ? (
                                    <X className="h-4 w-4" />
                                ) : (
                                    position + 1
                                )}
                            </span>
                            <span className="sr-only">
                                {t(`player.step.${state}`, { number: position + 1 })}
                            </span>
                        </li>
                    );
                })}
            </ol>

            <section className={`${platformPanel} mt-5 p-5 sm:p-7`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h1
                        id="theory-question-heading"
                        ref={headingRef}
                        tabIndex={-1}
                        className="scroll-mt-28 text-sm font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted-strong)] focus:outline-none"
                    >
                        {t('player.questionOf', { number: index + 1, total })}
                    </h1>
                    <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                        {t(`topics.${question.topic}`)} · {t('points', { count: question.points })}
                    </p>
                </div>

                <div className="mt-4">
                    <TheoryQuestionCard
                        key={question.id}
                        question={question}
                        locale={locale}
                        selected={answered ? question.chosenOption : draft}
                        onSelect={setDraft}
                        locked={answered || saving}
                        headingId="theory-question-heading"
                        showExplanation={false}
                    />
                </div>

                {answered ? (
                    <div ref={feedbackRef} tabIndex={-1} className="mt-5 focus:outline-none">
                        <p
                            role="status"
                            className={cn(
                                'flex items-center gap-2 text-base font-bold',
                                question.correct
                                    ? 'text-emerald-800 dark:text-emerald-200'
                                    : 'text-red-800 dark:text-red-200',
                            )}
                        >
                            {question.correct ? (
                                <Check className="h-5 w-5" aria-hidden="true" />
                            ) : (
                                <X className="h-5 w-5" aria-hidden="true" />
                            )}
                            {question.correct
                                ? t('player.correct')
                                : t('player.wrong', {
                                      letter: optionLetter(question.correctOption ?? 0),
                                  })}
                        </p>
                        {explanation && <TheoryExplanation html={explanation} />}
                        <div className="mt-5">
                            {allAnswered ? (
                                <button
                                    type="button"
                                    onClick={onShowResults}
                                    className={platformPrimaryButton}
                                >
                                    {t('player.seeResults')}
                                    <ArrowRight
                                        className="h-4 w-4 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={next}
                                    className={platformPrimaryButton}
                                >
                                    {t('player.next')}
                                    <ArrowRight
                                        className="h-4 w-4 rtl:rotate-180"
                                        aria-hidden="true"
                                    />
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={check}
                            disabled={draft === null || saving}
                            className={platformPrimaryButton}
                        >
                            {saving ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Check className="h-4 w-4" aria-hidden="true" />
                            )}
                            {t('player.check')}
                        </button>
                        <p className="text-sm text-[var(--platform-ink-muted-strong)]">
                            {draft === null ? t('player.pick') : t('player.final')}
                        </p>
                    </div>
                )}
                {error && (
                    <p role="alert" className={`${platformErrorText} mt-3`}>
                        {error}
                    </p>
                )}
            </section>
        </div>
    );
}
