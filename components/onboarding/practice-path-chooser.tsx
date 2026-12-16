'use client';

import { ArrowRight, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { PracticePath } from '@/lib/practice-paths';

type Props = {
    paths: PracticePath[];
    busy: boolean;
    onChoose: (path: PracticePath) => void;
};

/**
 * The end of onboarding (task T-05): the student picks how to start, and the choice is saved on
 * the profile. Each card's button goes to the path's first step.
 */
export function PracticePathChooser({ paths, busy, onChoose }: Props) {
    const t = useTranslations('onboarding.paths');

    return (
        <div className="space-y-3">
            <div>
                <h3 id="practice-path-title" className="text-base font-bold">
                    {t('title')}
                </h3>
                <p className="mt-1 text-sm leading-6 opacity-80">{t('subtitle')}</p>
            </div>
            <ul aria-labelledby="practice-path-title" className="grid gap-3 md:grid-cols-3">
                {paths.map((path) => (
                    <li
                        key={path.level}
                        className="flex flex-col gap-3 border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] p-4 text-[var(--platform-ink)]"
                    >
                        <div>
                            <p className="font-bold">{t(`${path.level}.title`)}</p>
                            <p className="mt-1 text-sm leading-6 text-[var(--platform-muted)]">
                                {t(`${path.level}.description`)}
                            </p>
                        </div>
                        <div className="mt-auto flex flex-col gap-2">
                            <button
                                type="button"
                                onClick={() => onChoose(path)}
                                disabled={busy}
                                className="inline-flex min-h-11 items-center justify-between gap-2 bg-[var(--platform-violet-strong)] px-4 text-start text-sm font-semibold text-white hover:bg-[var(--platform-violet)] disabled:opacity-60 dark:text-[var(--platform-on-accent)]"
                            >
                                {t(`links.${path.primary.kind}`)}
                                <ArrowRight
                                    className="h-4 w-4 shrink-0 rtl:rotate-180"
                                    aria-hidden="true"
                                />
                            </button>
                            {path.secondary.external ? (
                                <a
                                    href={path.secondary.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
                                >
                                    {t(`links.${path.secondary.kind}`)}
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span className="sr-only">{t('opensInNewTab')}</span>
                                </a>
                            ) : null}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
