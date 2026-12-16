import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import { TitleText } from '@/components/title-text';
import { cn } from '@/lib/utils';
import { platformDisplay, platformSans } from '@/lib/platform-fonts';
import type { TextDirection } from '@/lib/text-direction';
import { measureTitle } from '@/lib/title-typography';

type PlatformPageShellProps = HTMLAttributes<HTMLDivElement> & {
    contentClassName?: string;
};

export function PlatformPageShell({
    children,
    className,
    contentClassName,
    ...props
}: PlatformPageShellProps) {
    return (
        <div
            className={cn(
                'platform-page-shell',
                platformSans.variable,
                platformDisplay.variable,
                platformSans.className,
                className,
            )}
            {...props}
        >
            <div className={cn('platform-page-inner', contentClassName)}>{children}</div>
        </div>
    );
}

/** The page title's letter spacing in em, as `.platform-page-title` sets it. */
const PAGE_TITLE_TRACKING = -0.055;

/**
 * How a page title's size follows the room it has:
 * - `words`: the design's size, brought down only until the widest piece of the title
 *   that must stay whole (a word with a hyphen, "ONIA 2027") fits;
 * - `line`: the whole title on one line whenever that takes no less than 55% of the
 *   design's size; a longer title wraps between words at that smaller size.
 */
export type PlatformTitleFit = 'words' | 'line';

type PlatformPageTitleProps = {
    /** A plain title is set by the rules of `lib/title-typography.ts`. */
    children: ReactNode;
    fit?: PlatformTitleFit;
    /** For a title somebody wrote, from `textDirection`: it may not run as the page does. */
    dir?: TextDirection;
    className?: string;
};

/**
 * The page's `h1`. A title given as text never breaks at a hyphen and never leaves a
 * number alone on a line, and its size follows the width of its own box.
 */
export function PlatformPageTitle({
    children,
    fit = 'words',
    dir,
    className,
}: PlatformPageTitleProps) {
    if (typeof children !== 'string') {
        return (
            <h1 dir={dir} className={cn('platform-page-title', className)}>
                {children}
            </h1>
        );
    }

    const measure = measureTitle(children, PAGE_TITLE_TRACKING);

    return (
        <div className="platform-title-box">
            <h1
                dir={dir}
                className={cn('platform-page-title', className)}
                data-fit={fit}
                style={
                    {
                        '--title-unit-em': measure.unitEm,
                        '--title-line-em': measure.lineEm,
                    } as CSSProperties
                }
            >
                <TitleText text={children} units={measure.units} />
            </h1>
        </div>
    );
}

type PlatformPageHeaderProps = {
    title: ReactNode;
    description?: ReactNode;
    eyebrow?: ReactNode;
    icon?: LucideIcon;
    aside?: ReactNode;
    className?: string;
    /** See {@link PlatformTitleFit}. */
    titleFit?: PlatformTitleFit;
    /** See `dir` of {@link PlatformPageTitle}. */
    titleDir?: TextDirection;
};

export function PlatformPageHeader({
    title,
    description,
    eyebrow,
    icon: Icon,
    aside,
    className,
    titleFit,
    titleDir,
}: PlatformPageHeaderProps) {
    return (
        <header className={cn('platform-page-header', className)}>
            <div className="min-w-0">
                {eyebrow && (
                    <p className="platform-page-eyebrow">
                        {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                        <span>{eyebrow}</span>
                    </p>
                )}
                <PlatformPageTitle fit={titleFit} dir={titleDir}>
                    {title}
                </PlatformPageTitle>
                {description && <p className="platform-page-description">{description}</p>}
            </div>
            {aside && <div className="platform-page-aside">{aside}</div>}
        </header>
    );
}

type PlatformSectionHeadingProps = {
    title: ReactNode;
    titleId?: string;
    description?: ReactNode;
    eyebrow?: ReactNode;
    action?: ReactNode;
    className?: string;
};

export function PlatformSectionHeading({
    title,
    titleId,
    description,
    eyebrow,
    action,
    className,
}: PlatformSectionHeadingProps) {
    return (
        <div className={cn('platform-section-heading', className)}>
            <div className="min-w-0">
                {eyebrow && <p className="platform-section-eyebrow">{eyebrow}</p>}
                <h2 id={titleId} className="platform-section-title">
                    {title}
                </h2>
                {description && <p className="platform-section-description">{description}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}

type PlatformEmptyStateProps = {
    title: ReactNode;
    description?: ReactNode;
    icon?: LucideIcon;
    action?: ReactNode;
    className?: string;
};

export function PlatformEmptyState({
    title,
    description,
    icon: Icon,
    action,
    className,
}: PlatformEmptyStateProps) {
    return (
        <div className={cn('platform-empty-state', className)}>
            {Icon && (
                <span className="platform-empty-icon">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
            )}
            <h2 className="text-lg font-semibold tracking-[-0.025em] text-[var(--platform-ink)]">
                {title}
            </h2>
            {description && (
                <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--platform-ink-muted)]">
                    {description}
                </p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}
