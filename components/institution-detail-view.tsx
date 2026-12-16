import { InlineUserName } from '@/components/inline-user-name';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import {
    AlertTriangle,
    ArrowLeft,
    Building2,
    ChevronRight,
    Globe,
    Home,
    MapPin,
    RefreshCw,
    ShieldCheck,
    Users,
} from 'lucide-react';

import { CountryFlag } from '@/components/country-flag';
import {
    InstitutionMemberBadge,
    InstitutionMembership,
    InstitutionMembershipControl,
} from '@/components/institution-membership';
import {
    PlatformEmptyState,
    PlatformPageHeader,
    PlatformSectionHeading,
} from '@/components/platform-page-shell';
import { SeasonLeaderboardSection } from '@/components/season-leaderboard-section';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { getCountryDisplayName } from '@/lib/country-display';
import type { SeasonBoard } from '@/lib/season-leaderboard';
import type { InstitutionResponse, InstitutionType } from '@/lib/types';
import { cn } from '@/lib/utils';

type InstitutionDetailViewProps = {
    institution: InstitutionResponse;
    /** This season's leaderboard of the school, or null when the server could not read it. */
    seasonBoard: SeasonBoard | null;
    locale: string;
    /** Only a signed-in visitor gets the control to join or leave the school. */
    signedIn: boolean;
};

/**
 * The page of a school, rendered on the server so that its HTML holds the school.
 * Joining or leaving it, and the season leaderboard's retry, run in the browser.
 */
export async function InstitutionDetailView({
    institution,
    seasonBoard,
    locale,
    signedIn,
}: InstitutionDetailViewProps) {
    const t = await getTranslations({ locale });

    const typeLabels: Record<InstitutionType, string> = {
        GIMNAZIU: t('institutions.types.gimnaziu'),
        LICEU: t('institutions.types.liceu'),
        FACULTATE: t('institutions.types.facultate'),
    };
    const typeLabel = typeLabels[institution.type];
    const isRomanian = institution.country?.code === 'RO';
    const countryName = institution.country
        ? getCountryDisplayName(institution.country, locale)
        : null;
    const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

    const content = (
        <>
            <nav
                aria-label={t('institutions.title')}
                className="mb-7 flex min-h-11 items-center gap-2 overflow-x-auto text-sm text-[var(--platform-ink-muted)]"
            >
                <Link
                    href="/"
                    aria-label={t('common.appName')}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-transparent hover:border-[var(--platform-line)] hover:bg-[var(--platform-paper-strong)]"
                >
                    <Home className="h-4 w-4" aria-hidden="true" />
                </Link>
                <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <Link
                    href="/institutions"
                    className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold hover:text-[var(--platform-violet)] hover:underline"
                >
                    {t('institutions.title')}
                </Link>
                <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span
                    dir="auto"
                    className="truncate font-medium text-[var(--platform-ink)]"
                    aria-current="page"
                >
                    {institution.name}
                </span>
            </nav>

            <PlatformPageHeader
                eyebrow={typeLabel}
                icon={Building2}
                title={<span dir="auto">{institution.name}</span>}
                description={
                    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                        {isRomanian ? (
                            <>
                                <Link
                                    href={`/countries/RO/counties/${institution.county.id}`}
                                    className="font-medium underline-offset-4 hover:text-[var(--platform-violet)] hover:underline"
                                >
                                    {institution.county.name}
                                </Link>
                                <span aria-hidden="true">·</span>
                            </>
                        ) : null}
                        {institution.country ? (
                            <Link
                                href={`/countries/${institution.country.code}`}
                                className="font-medium underline-offset-4 hover:text-[var(--platform-violet)] hover:underline"
                            >
                                {countryName}
                            </Link>
                        ) : null}
                    </span>
                }
                aside={signedIn ? <InstitutionMembershipControl /> : undefined}
            />

            <dl
                className={cn(
                    'mt-8 grid grid-cols-2 border-y border-[var(--platform-line-strong)] bg-[var(--platform-paper-strong)]',
                    isRomanian ? 'md:grid-cols-4' : 'md:grid-cols-3',
                )}
            >
                <InstitutionMetric
                    icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
                    label={t('rankings.type')}
                    value={typeLabel}
                />
                {isRomanian ? (
                    <InstitutionMetric
                        icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
                        label={t('rankings.county')}
                        value={institution.county.name}
                    />
                ) : null}
                <InstitutionMetric
                    icon={
                        institution.country ? (
                            <CountryFlag
                                countryCode={institution.country.code}
                                countryName={countryName ?? institution.country.name}
                                size="sm"
                            />
                        ) : (
                            <Globe className="h-5 w-5" aria-hidden="true" />
                        )
                    }
                    label={t('institutions.country')}
                    value={countryName || t('common.na')}
                />
                <InstitutionMetric
                    icon={<Users className="h-5 w-5" aria-hidden="true" />}
                    label={t('institutions.totalMembers')}
                    value={new Intl.NumberFormat(locale).format(institution.memberCount)}
                />
            </dl>

            <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)] lg:gap-14">
                <section aria-label={t('institutions.about')}>
                    <PlatformSectionHeading
                        title={t('institutions.about')}
                        eyebrow={t('institutions.title')}
                    />
                    <div className="border-b border-[var(--platform-line)] py-6">
                        {institution.description ? (
                            <p
                                className="max-w-[70ch] text-pretty text-base leading-7 text-[var(--platform-ink-muted-strong)]"
                                dir="auto"
                            >
                                {institution.description}
                            </p>
                        ) : (
                            <p className="text-sm text-[var(--platform-ink-muted)]">
                                {t('institutions.description')}
                            </p>
                        )}
                    </div>
                </section>

                <aside
                    aria-label={t('institutions.about')}
                    className="border-y border-[var(--platform-line-strong)]"
                >
                    {institution.address ? (
                        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 border-b border-[var(--platform-line)] py-4">
                            <span className="grid h-11 w-11 place-items-center bg-[var(--platform-citron)] text-[var(--platform-on-accent)]">
                                <MapPin className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                                    {t('institutions.address')}
                                </p>
                                <p
                                    className="mt-1 text-sm leading-6 text-[var(--platform-ink)]"
                                    dir="auto"
                                >
                                    {institution.address}
                                </p>
                            </div>
                        </div>
                    ) : null}
                    {institution.website ? (
                        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 py-4">
                            <span className="grid h-11 w-11 place-items-center bg-[var(--platform-violet)] text-white dark:text-[var(--platform-on-accent)]">
                                <Globe className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                                    {t('institutions.website')}
                                </p>
                                <a
                                    href={institution.website}
                                    dir="ltr"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 inline-flex min-h-11 max-w-full items-center break-all text-sm font-semibold text-[var(--platform-violet)] underline decoration-[var(--platform-coral)] decoration-2 underline-offset-4"
                                >
                                    {institution.website}
                                </a>
                            </div>
                        </div>
                    ) : null}
                    {!institution.address && !institution.website ? (
                        <div className="py-6 text-sm text-[var(--platform-ink-muted)]">
                            {t('common.na')}
                        </div>
                    ) : null}
                </aside>
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
                {institution.autoApproveRequests ? (
                    <span className="inline-flex min-h-11 items-center gap-2 border border-[var(--platform-line-strong)] bg-[var(--platform-citron)] px-4 text-sm font-semibold text-[var(--platform-on-accent)]">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {t('institutions.autoApproveEnabled')}
                    </span>
                ) : null}
                {signedIn ? <InstitutionMemberBadge /> : null}
            </div>

            <SeasonLeaderboardSection institutionId={institution.id} initialBoard={seasonBoard} />

            {institution.moderators?.length ? (
                <section className="mt-12" aria-label={t('institutions.moderators')}>
                    <PlatformSectionHeading
                        title={t('institutions.moderators')}
                        description={t('institutions.moderatorsDescription')}
                    />
                    <ul className="border-t border-[var(--platform-line-strong)]">
                        {institution.moderators.map((moderator, index) => (
                            <li
                                key={moderator.userId}
                                className="grid min-h-16 grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 border-b border-[var(--platform-line)] py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto]"
                            >
                                <span className="font-mono text-xs font-bold tabular-nums text-[var(--platform-violet)]">
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <span
                                    className="truncate font-semibold text-[var(--platform-ink)]"
                                    dir="auto"
                                >
                                    <InlineUserName
                                        name={moderator.username}
                                        identityPresentation={moderator.identityPresentation}
                                    />
                                </span>
                                <time
                                    dateTime={moderator.assignedAt.toISOString()}
                                    className="col-start-2 text-xs text-[var(--platform-ink-muted)] sm:col-start-3"
                                >
                                    {t('institutions.assignedAt', {
                                        date: dateFormatter.format(moderator.assignedAt),
                                    })}
                                </time>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}
        </>
    );

    return signedIn ? (
        <InstitutionMembership institutionId={institution.id} institutionName={institution.name}>
            {content}
        </InstitutionMembership>
    ) : (
        content
    );
}

/** A school the server could not read: the page offers to read it again. */
export async function InstitutionLoadError({
    institutionId,
    locale,
}: {
    institutionId: number;
    locale: string;
}) {
    const t = await getTranslations({ locale });

    return (
        <>
            <PlatformPageHeader
                eyebrow={t('institutions.title')}
                icon={Building2}
                title={t('institutions.error')}
                description={t('institutions.description')}
            />
            <PlatformEmptyState
                className="mt-8"
                icon={AlertTriangle}
                title={t('institutions.loadError')}
                action={
                    <div className="flex flex-wrap justify-center gap-3">
                        <Button asChild className="min-h-11 rounded-none px-5">
                            <a href={`/${locale}/institutions/${institutionId}`}>
                                <RefreshCw className="me-2 h-4 w-4" aria-hidden="true" />
                                {t('common.retry')}
                            </a>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-11 rounded-none border-[var(--platform-line-strong)] bg-[var(--platform-paper)] px-5"
                        >
                            <Link href="/institutions">
                                <ArrowLeft className="me-2 h-4 w-4 rtl:rotate-180" />
                                {t('institutions.backToList')}
                            </Link>
                        </Button>
                    </div>
                }
            />
        </>
    );
}

function InstitutionMetric({
    icon,
    label,
    value,
}: {
    icon: ReactNode;
    label: string;
    value: ReactNode;
}) {
    return (
        <div className="grid min-h-28 grid-cols-[2.5rem_minmax(0,1fr)] grid-rows-[auto_1fr] items-center gap-x-3 border-b border-e border-[var(--platform-line)] p-4 even:border-e-0 md:border-b-0 md:even:border-e md:last:border-e-0">
            <dt className="col-start-2 self-end text-xs font-bold uppercase tracking-[0.08em] text-[var(--platform-ink-muted)]">
                {label}
            </dt>
            <dd className="col-span-2 grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3">
                <span
                    className="grid h-10 w-10 shrink-0 place-items-center bg-[var(--platform-citron)] text-[var(--platform-on-accent)]"
                    aria-hidden="true"
                >
                    {icon}
                </span>
                <span
                    className="min-w-0 truncate text-sm font-semibold text-[var(--platform-ink)]"
                    dir="auto"
                >
                    {value}
                </span>
            </dd>
        </div>
    );
}
