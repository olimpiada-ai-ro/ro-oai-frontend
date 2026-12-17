import { InlineUserName } from '@/components/inline-user-name';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/routing';
import { formatPoints, type ClassLeaderboardRow } from '@/lib/classes';
import { getProfileUrl } from '@/lib/profile-utils';
import type { Locale } from '@/lib/types';

/**
 * The class leaderboard (task T-16): this season's points on public problems, among the
 * class's students only.
 */
export async function ClassLeaderboard({
    rows,
    season,
    locale,
}: {
    rows: ClassLeaderboardRow[];
    season: string;
    locale: Locale;
}) {
    const t = await getTranslations('classes.leaderboard');

    if (rows.length === 0) {
        return <p className="text-sm text-[var(--platform-ink-muted)]">{t('empty')}</p>;
    }

    return (
        <div className="overflow-x-auto border border-[var(--platform-line-strong)] bg-[var(--platform-paper)]">
            <table className="w-full min-w-[22rem] border-collapse text-sm">
                <caption className="sr-only">{t('caption', { season })}</caption>
                <thead>
                    <tr className="border-b border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)] text-left text-xs font-bold uppercase tracking-[0.1em] text-[var(--platform-ink-muted)]">
                        <th scope="col" className="w-14 px-4 py-3">
                            {t('rank')}
                        </th>
                        <th scope="col" className="px-4 py-3">
                            {t('student')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                            {t('solved')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                            {t('points')}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr
                            key={row.userId}
                            className={
                                row.you
                                    ? 'border-b border-[var(--platform-line)] bg-[color-mix(in_oklch,var(--platform-citron)_22%,var(--platform-paper))] last:border-b-0'
                                    : 'border-b border-[var(--platform-line)] last:border-b-0'
                            }
                        >
                            <td className="px-4 py-3 font-bold tabular-nums text-[var(--platform-ink)]">
                                {row.rank}
                            </td>
                            <th scope="row" className="px-4 py-3 text-left font-semibold">
                                <Link
                                    href={getProfileUrl(row.userId, row.username)}
                                    className="text-[var(--platform-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)]"
                                >
                                    <bdi>
                                        <InlineUserName
                                            name={row.username}
                                            identityPresentation={row.identityPresentation}
                                        />
                                    </bdi>
                                </Link>
                                {row.you && (
                                    <span className="ms-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--platform-violet-strong)] dark:text-[var(--platform-violet)]">
                                        {t('you')}
                                    </span>
                                )}
                            </th>
                            <td className="px-4 py-3 text-right tabular-nums text-[var(--platform-ink-muted-strong)]">
                                {row.solved}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--platform-ink)]">
                                {formatPoints(row.score, locale)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
