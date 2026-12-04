'use client';

import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { TheoryHtml } from '@/components/theory/theory-html';
import { localizeQuestion, type TheoryQuestion } from '@/lib/theory';
import { cn } from '@/lib/utils';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

/** `A`, `B`, `C`… for an option's position. */
export function optionLetter(index: number): string {
    return LETTERS[index] ?? String(index + 1);
}

/**
 * A question with its options as radio buttons (task T-17). Once the answer may be
 * shown, the right option and a wrong choice are marked with an icon and words, never
 * with colour alone, and the explanation follows.
 */
export function TheoryQuestionCard({
    question,
    locale,
    selected,
    onSelect,
    locked,
    headingId,
    showExplanation = true,
}: {
    question: TheoryQuestion;
    locale: string;
    /** The option shown as chosen: the saved one, or one picked and not sent yet. */
    selected: number | null;
    onSelect?: (option: number) => void;
    /** No more changes: the answer is final or the session is over. */
    locked: boolean;
    headingId: string;
    showExplanation?: boolean;
}) {
    const t = useTranslations('theory.question');
    const texts = localizeQuestion(question, locale);
    const revealed = question.correctOption !== null;
    const groupName = `theory-question-${question.id}`;
    const promptId = `${groupName}-prompt`;

    return (
        <div>
            <fieldset
                disabled={locked}
                aria-labelledby={headingId}
                aria-describedby={promptId}
                className="min-w-0"
            >
                <div id={promptId}>
                    <TheoryHtml
                        html={texts.prompt}
                        className="text-base leading-7 sm:text-lg sm:leading-8 [&_p]:max-w-[70ch]"
                    />
                </div>
                <ul className="mt-5 space-y-3">
                    {texts.options.map((option, index) => {
                        const chosen = selected === index;
                        const right = revealed && question.correctOption === index;
                        const wrong = revealed && chosen && !right;
                        return (
                            <li key={index}>
                                <label
                                    className={cn(
                                        'flex min-h-14 cursor-pointer items-start gap-3 border-2 bg-[var(--platform-paper)] p-3 transition-colors sm:p-4',
                                        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--platform-focus)] has-[:focus-visible]:ring-offset-2',
                                        locked && 'cursor-default',
                                        right
                                            ? 'border-emerald-700 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950/40'
                                            : wrong
                                              ? 'border-red-700 bg-red-50 dark:border-red-400 dark:bg-red-950/40'
                                              : chosen
                                                ? 'border-[var(--platform-violet)] bg-[color-mix(in_oklch,var(--platform-violet)_10%,var(--platform-paper))]'
                                                : 'border-[var(--platform-line-strong)]',
                                        !locked &&
                                            !chosen &&
                                            'hover:bg-[var(--platform-paper-strong)]',
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name={groupName}
                                        value={index}
                                        checked={chosen}
                                        onChange={() => onSelect?.(index)}
                                        className="sr-only"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'grid h-8 w-8 shrink-0 place-items-center border-2 text-sm font-bold',
                                            right
                                                ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950'
                                                : wrong
                                                  ? 'border-red-700 bg-red-700 text-white dark:border-red-400 dark:bg-red-400 dark:text-red-950'
                                                  : chosen
                                                    ? 'border-[var(--platform-violet)] bg-[var(--platform-violet)] text-white dark:text-[var(--platform-on-accent)]'
                                                    : 'border-[var(--platform-line-strong)] text-[var(--platform-ink)]',
                                        )}
                                    >
                                        {right ? (
                                            <Check className="h-4 w-4" />
                                        ) : wrong ? (
                                            <X className="h-4 w-4" />
                                        ) : (
                                            optionLetter(index)
                                        )}
                                    </span>
                                    <span className="min-w-0 flex-1 pt-0.5">
                                        <span className="sr-only">
                                            {t('optionLetter', { letter: optionLetter(index) })}
                                        </span>
                                        <TheoryHtml
                                            html={option}
                                            inline
                                            className="text-sm leading-6 sm:text-base sm:leading-7"
                                        />
                                        {(right || wrong) && (
                                            <span
                                                className={cn(
                                                    'mt-1 block text-xs font-bold uppercase tracking-[0.08em]',
                                                    right
                                                        ? 'text-emerald-800 dark:text-emerald-200'
                                                        : 'text-red-800 dark:text-red-200',
                                                )}
                                            >
                                                {right
                                                    ? chosen
                                                        ? t('yourAnswerCorrect')
                                                        : t('correctAnswer')
                                                    : t('yourAnswerWrong')}
                                            </span>
                                        )}
                                    </span>
                                </label>
                            </li>
                        );
                    })}
                </ul>
            </fieldset>

            {revealed && showExplanation && texts.explanation && (
                <TheoryExplanation html={texts.explanation} />
            )}
        </div>
    );
}

/** Why the right option is right, shown once the answer may be shown. */
export function TheoryExplanation({ html }: { html: string }) {
    const t = useTranslations('theory.question');
    return (
        <div className="mt-5 border-s-4 border-[var(--platform-citron)] bg-[var(--platform-paper-strong)] p-4 sm:p-5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                {t('explanation')}
            </p>
            <TheoryHtml
                html={html}
                className="mt-2 text-sm leading-7 sm:text-base [&_p]:max-w-[72ch]"
            />
        </div>
    );
}
