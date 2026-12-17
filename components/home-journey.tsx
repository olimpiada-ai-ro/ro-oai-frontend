import { ArrowUpRight } from 'lucide-react';

import { Link } from '@/i18n/routing';
import { ACADEMY_SITE_URL, ACADEMY_TRACKS } from '@/lib/sister-sites';
import type { Locale } from '@/lib/types';

type JourneyStep = {
    href: string;
    title: string;
    description: string;
};

export function HomeJourney({
    ariaLabel,
    locale,
    steps,
}: {
    ariaLabel: string;
    locale: Locale;
    steps: JourneyStep[];
}) {
    const tracks = locale === 'ro' || locale === 'en' ? ACADEMY_TRACKS[locale] : null;
    const indexFormatter = new Intl.NumberFormat(locale, {
        minimumIntegerDigits: 2,
        useGrouping: false,
    });

    return (
        <nav
            aria-label={ariaLabel}
            className="border-y border-[color:var(--home-line)] bg-[var(--home-paper-strong)]"
        >
            <ol className="mx-auto grid max-w-[90rem] lg:grid-cols-[0.95fr_1.25fr_1fr]">
                {steps.map((step, index) => (
                    <li
                        key={step.href}
                        className="border-b border-[color:var(--home-line)] last:border-b-0 lg:border-b-0 lg:border-e"
                    >
                        <Link
                            href={step.href}
                            className="group grid min-h-36 grid-cols-[auto_1fr_auto] gap-5 px-5 py-7 outline-none transition-colors duration-200 hover:bg-[var(--home-paper)] focus-visible:bg-[var(--home-paper)] focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--home-coral)] sm:px-8 lg:min-h-48 lg:grid-cols-[auto_1fr] lg:content-between xl:px-10"
                        >
                            <span className="home-display text-sm tabular-nums text-[var(--home-violet)]">
                                {indexFormatter.format(index + 1)}
                            </span>
                            <ArrowUpRight
                                className="col-start-3 h-5 w-5 text-[var(--home-violet)] transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1 rtl:-rotate-90 rtl:group-hover:-translate-x-1 lg:col-start-2 lg:justify-self-end"
                                aria-hidden="true"
                            />
                            <div className="col-start-2 row-start-1 self-center lg:col-span-2 lg:row-start-2">
                                <h2 className="text-xl font-semibold tracking-[-0.025em] text-[var(--home-ink)]">
                                    {step.title}
                                </h2>
                                <p className="mt-2 max-w-[48ch] text-sm leading-6 text-[color:var(--home-ink-muted)]">
                                    {step.description}
                                </p>
                            </div>
                        </Link>
                    </li>
                ))}
            </ol>
            {tracks && (
                <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-7 border-t border-[color:var(--home-line)] px-5 py-3 text-sm sm:px-8 xl:px-10">
                    <span className="font-semibold text-[var(--home-ink)]">Academia AI</span>
                    {tracks.map(({ path, label }) => (
                        <a
                            key={path}
                            href={ACADEMY_SITE_URL + path}
                            className="inline-flex min-h-11 items-center gap-1 font-medium text-[var(--home-violet)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            {label}
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-4 shrink-0 rtl:-rotate-90"
                            />
                        </a>
                    ))}
                </div>
            )}
        </nav>
    );
}
