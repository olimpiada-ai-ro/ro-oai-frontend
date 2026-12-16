import { ArrowRight, BookOpen, ExternalLink, FlaskConical, Timer } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { getLocaleDirection } from '@/lib/i18n-config';
import { localizedTitle, nextStepHref, type PathNextStep } from '@/lib/onia-path';
import { textDirection } from '@/lib/text-direction';
import type { Locale } from '@/lib/types';

const buttonClassName =
    'inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-violet)] px-5 text-sm font-bold text-white shadow-[3px_3px_0_var(--platform-line)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] focus-visible:ring-offset-2 dark:text-[var(--platform-on-accent)]';

/**
 * "Continuă de unde ai rămas" (task T-10): the first unfinished step of the student's
 * current module, with a direct link to it.
 */
export async function PathNextStepLink({ step, locale }: { step: PathNextStep; locale: string }) {
    const t = await getTranslations('path.next');
    const { href, external } = nextStepHref(step);
    const title = localizedTitle(step, locale) ?? t('untitled');
    const Icon = step.kind === 'LESSON' ? BookOpen : step.kind === 'PROBLEM' ? FlaskConical : Timer;
    const action =
        step.kind === 'LESSON'
            ? t('openLesson')
            : step.kind === 'PROBLEM'
              ? t('solveProblem')
              : t('simulate');

    return (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--platform-ink-muted)]">
                    <Icon className="h-4 w-4 text-[var(--platform-violet)]" aria-hidden="true" />
                    {t(`kind.${step.kind}`)}
                </p>
                <p
                    dir={textDirection(title, getLocaleDirection(locale as Locale))}
                    className="mt-1 text-pretty text-lg font-bold text-[var(--platform-ink)]"
                >
                    {title}
                </p>
            </div>
            {external ? (
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClassName}
                >
                    {action}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">{t('opensAcademy')}</span>
                </a>
            ) : (
                <Link href={href} className={buttonClassName}>
                    {action}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </Link>
            )}
        </div>
    );
}
