'use client';

import { useTranslations } from 'next-intl';

import { useCompetitionData } from '@/components/competition-data-provider';
import { Link } from '@/i18n/routing';
import { ACADEMY_SITE_URL, ONIA_SITE_URL } from '@/lib/sister-sites';
import { cn } from '@/lib/utils';

const linkClassName =
    'inline-flex h-full items-center px-2.5 underline-offset-4 transition-colors hover:text-[var(--header-ink)] hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-[var(--header-focus)] sm:px-3';

/**
 * The strip that links the three sites of the olympiad (task T-22, UX-13): the ONIA site,
 * this platform for practice, and Academia AI for lessons. The same three entries, in the
 * same order, sit at the top of each site. It stays out of the way for a participant of a
 * round in competition mode (the callers the mode restricts), who should not be sent
 * elsewhere during the round.
 */
export function SiteSwitcher() {
    const t = useTranslations('siteSwitcher');
    const { isAnyCompetitionOngoing } = useCompetitionData();

    if (isAnyCompetitionOngoing) return null;

    return (
        <nav
            aria-label={t('label')}
            className="site-switcher border-b border-[var(--header-line)] bg-[var(--header-surface-strong)] text-[var(--header-ink-muted-strong)]"
        >
            <ul className="mx-auto flex h-9 max-w-[90rem] items-stretch px-1 text-xs font-semibold sm:px-2.5 lg:px-3.5">
                <li className="flex">
                    <a href={ONIA_SITE_URL} title={t('oniaTitle')} className={linkClassName}>
                        {t('onia')}
                    </a>
                </li>
                <li className="flex">
                    <Link
                        href="/"
                        aria-current="page"
                        title={t('practiceTitle')}
                        className={cn(
                            linkClassName,
                            'bg-[var(--header-selected)] text-[var(--header-selected-ink)] hover:text-[var(--header-selected-ink)]',
                        )}
                    >
                        {t('practice')}
                    </Link>
                </li>
                <li className="flex">
                    <a href={ACADEMY_SITE_URL} title={t('learnTitle')} className={linkClassName}>
                        {t('learn')}
                    </a>
                </li>
            </ul>
        </nav>
    );
}
