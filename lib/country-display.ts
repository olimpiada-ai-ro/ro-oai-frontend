import type { Country, CountryOverview, County, CountyResponse } from '@/lib/types';

/** Only the fields used by the public directory and country header cross the SSR boundary. */
export function countrySummary({ country, statistics, hasCountyBreakdown }: CountryOverview) {
    return {
        country,
        hasCountyBreakdown,
        statistics: {
            totalUsers: statistics.totalUsers,
            totalInstitutions: statistics.totalInstitutions,
        },
    };
}

export type CountrySummary = ReturnType<typeof countrySummary>;

// The county directory only needs totals. On a county page include the aggregate
// breakdown and school links, leaving the rest of each institution's record out.
export function countySummary({ id, code, name, statistics }: CountyResponse) {
    return {
        id,
        code,
        name,
        statistics: statistics && {
            totalUsers: statistics.totalUsers,
            totalInstitutions: statistics.totalInstitutions,
        },
    };
}

export function countyDetail(county: CountyResponse) {
    const { statistics } = county;
    return {
        ...countySummary(county),
        statistics: statistics && {
            totalUsers: statistics.totalUsers,
            totalInstitutions: statistics.totalInstitutions,
            usersByType: statistics.usersByType,
            institutionsByType: statistics.institutionsByType,
            topInstitutions: statistics.topInstitutions.map(({ id, name, type, memberCount }) => ({
                id,
                name,
                type,
                memberCount,
            })),
        },
    };
}

export type CountySummary = ReturnType<typeof countySummary>;
export type CountyDetail = ReturnType<typeof countyDetail>;

/**
 * Prefer the browser's localized region names while keeping API-provided names
 * as a reliable fallback for older runtimes and uncommon country codes.
 */
export function getCountryDisplayName(
    country: Pick<Country, 'code' | 'name' | 'nameRo'>,
    locale: string,
): string {
    try {
        const localizedName = new Intl.DisplayNames([locale], { type: 'region' }).of(
            country.code.toUpperCase(),
        );

        if (localizedName && localizedName.toUpperCase() !== country.code.toUpperCase()) {
            return localizedName;
        }
    } catch {
        // Intl.DisplayNames is unavailable or the locale/code is unsupported.
    }

    return locale === 'ro' && country.nameRo ? country.nameRo : country.name;
}

export function getInstitutionLocationLabel(
    institution: { country?: Country | null; county?: County | null },
    locale: string,
): string {
    if (!institution.country) {
        return institution.county?.name ?? '';
    }

    const countryName = getCountryDisplayName(institution.country, locale);
    if (institution.country.code.toUpperCase() !== 'RO') {
        return countryName;
    }

    return institution.county?.name ? `${institution.county.name}, ${countryName}` : countryName;
}
