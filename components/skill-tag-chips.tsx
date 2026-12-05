import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { parseSkillTags, skillTagSlug, teachingSkillTags } from '@/lib/skill-tags';
import { cn } from '@/lib/utils';

const chipClassName =
    'inline-flex min-h-7 items-center border border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-2 text-xs font-semibold text-[var(--platform-ink-muted-strong)]';

/**
 * A problem's skill tags (task T-28). On a problem page each tag links to the catalog
 * filtered by it; inside a card, which is itself a link, they are plain labels and only
 * say what the problem is about (no metric tags).
 */
export function SkillTagChips({
    tags,
    linked = false,
    teachingOnly = false,
    max,
    className,
}: {
    tags: readonly string[] | null | undefined;
    linked?: boolean;
    teachingOnly?: boolean;
    max?: number;
    className?: string;
}) {
    const t = useTranslations('skillTags');
    const shown = (teachingOnly ? teachingSkillTags(tags) : parseSkillTags(tags ?? [])).slice(
        0,
        max ?? undefined,
    );
    if (shown.length === 0) return null;

    return (
        <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label={t('label')}>
            {shown.map((tag) => (
                <li key={tag}>
                    {linked ? (
                        <Link
                            href={`/problems?tag=${skillTagSlug(tag)}`}
                            className={cn(
                                chipClassName,
                                'min-h-9 underline-offset-4 transition-colors hover:border-[var(--platform-violet)] hover:text-[var(--platform-violet-strong)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--platform-focus)] dark:hover:text-[var(--platform-violet)]',
                            )}
                        >
                            {t(`tags.${tag}`)}
                        </Link>
                    ) : (
                        <span className={chipClassName}>{t(`tags.${tag}`)}</span>
                    )}
                </li>
            ))}
        </ul>
    );
}
