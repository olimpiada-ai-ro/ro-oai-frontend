'use client';

import { useDirection } from '@radix-ui/react-direction';
import { useEffect, useState } from 'react';
import { ArrowRight, PartyPopper } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { SkillTagChips } from '@/components/skill-tag-chips';
import { useSubmissionNotifications } from '@/components/submission-notification-provider';
import { Link } from '@/i18n/routing';
import { fetchNextProblem, isSolvingScore, type NextProblem } from '@/lib/problem-guidance';
import { getProblemContent } from '@/lib/problem-translations';
import { isolated } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';

/**
 * After a solve (the full 100 points), the problem to try next (task T-19): the next
 * problem of the student's ONIA Path module, else one that shares a skill tag and is one
 * step harder, else the recommended one. It appears when the page opens on a solved
 * problem, and as soon as an evaluation reaches 100.
 */
export function NextProblemCard({
    problemId,
    initiallySolved,
}: {
    problemId: number;
    initiallySolved: boolean;
}) {
    const t = useTranslations('problemGuidance.next');
    const page = useDirection();
    const tDifficulty = useTranslations('difficulty');
    const locale = useLocale() as Locale;
    const { notifications } = useSubmissionNotifications();
    const solvedNow = notifications.some(
        (notification) =>
            notification.problemId === problemId &&
            notification.status === 'EVALUATED' &&
            isSolvingScore(notification.finalScore),
    );
    const solved = initiallySolved || solvedNow;
    const [next, setNext] = useState<NextProblem | null>(null);

    useEffect(() => {
        if (!solved) return;
        let cancelled = false;
        void fetchNextProblem(problemId).then((suggestion) => {
            if (!cancelled) setNext(suggestion);
        });
        return () => {
            cancelled = true;
        };
    }, [problemId, solved]);

    if (!solved || !next) return null;

    const content = getProblemContent(next.problem, locale);
    const moduleTitle =
        locale === 'ro' ? next.pathModuleTitle : (next.pathModuleTitleEn ?? next.pathModuleTitle);
    const reason =
        next.reason === 'SAME_TAG_HARDER'
            ? t('reasonSameTagHarder')
            : next.reason === 'PATH'
              ? t('reasonPath', { module: isolated(moduleTitle ?? '', page) })
              : t('reasonRecommended');

    return (
        <aside
            aria-labelledby="next-problem-heading"
            className="mt-6 grid gap-4 border border-[var(--platform-line-strong)] bg-[color-mix(in_oklch,var(--platform-citron)_22%,var(--platform-paper))] p-5 shadow-[5px_5px_0_var(--platform-line)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-7"
        >
            <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted-strong)]">
                    <PartyPopper className="h-4 w-4" aria-hidden="true" />
                    {t('eyebrow')}
                </p>
                <h2
                    id="next-problem-heading"
                    className="mt-2 text-pretty text-xl font-bold tracking-[-0.025em] text-[var(--platform-ink)]"
                >
                    {t('title', { title: isolated(content.title, page) })}
                </h2>
                <p className="mt-1 text-sm text-[var(--platform-ink-muted-strong)]">
                    {reason}{' '}
                    <span className="font-semibold">
                        {tDifficulty(next.problem.difficulty.toLowerCase())}
                    </span>
                </p>
                <SkillTagChips
                    tags={next.problem.skillTags}
                    teachingOnly
                    max={4}
                    className="mt-3"
                />
            </div>
            <Link
                href={`/problems/${next.problem.id}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]"
            >
                {t('open')}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
        </aside>
    );
}
