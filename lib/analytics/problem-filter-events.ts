/**
 * What changed when the visitor changed the filters of the problem catalog, as analytics
 * events: one `filter_apply` for each filter turned on or off, one `search` for a new
 * search. Which filters people reach for says what they are looking for.
 */

import type { AnalyticsEvent } from './types';

/** The parts of the catalog's filters that are compared; ids and tags as texts. */
export interface FilterSnapshot {
    search: string;
    difficulty: readonly string[];
    categoryIds: readonly (string | number)[];
    competitionIds: readonly (string | number)[];
    sources: readonly string[];
    tags: readonly string[];
    status?: string | null;
    sort?: string | null;
}

const LISTS = [
    ['difficulty', 'difficulty'],
    ['categoryIds', 'category'],
    ['competitionIds', 'competition'],
    ['sources', 'source'],
    ['tags', 'skill_tag'],
] as const;

function hasAny(snapshot: FilterSnapshot): boolean {
    return (
        Boolean(snapshot.search.trim()) ||
        Boolean(snapshot.status) ||
        LISTS.some(([key]) => snapshot[key].length > 0)
    );
}

function filterEvent(
    filterType: string,
    filterValue: string,
    filterAction: 'add' | 'remove' | 'clear' | 'set',
): AnalyticsEvent {
    return {
        name: 'filter_apply',
        properties: { eventCategory: 'engagement', filterType, filterValue, filterAction },
    };
}

/**
 * The events for a change from `previous` to `next`. Clearing everything at once is one
 * event, not one for every filter that was on.
 */
export function describeProblemFilterChange(
    previous: FilterSnapshot,
    next: FilterSnapshot,
): AnalyticsEvent[] {
    if (hasAny(previous) && !hasAny(next)) {
        return [filterEvent('all', 'all', 'clear')];
    }

    const events: AnalyticsEvent[] = [];

    for (const [key, filterType] of LISTS) {
        const before = previous[key].map(String);
        const after = next[key].map(String);
        for (const value of after.filter((item) => !before.includes(item))) {
            events.push(filterEvent(filterType, value, 'add'));
        }
        for (const value of before.filter((item) => !after.includes(item))) {
            events.push(filterEvent(filterType, value, 'remove'));
        }
    }

    const status = next.status ?? '';
    if (status !== (previous.status ?? '')) {
        events.push(filterEvent('status', status || 'all', status ? 'set' : 'remove'));
    }

    const sort = next.sort ?? '';
    if (sort !== (previous.sort ?? '')) {
        events.push(filterEvent('sort', sort || 'default', 'set'));
    }

    const search = next.search.trim();
    if (search && search !== previous.search.trim()) {
        // What is searched for in the catalog is a topic or a problem's name, not a
        // person; the tracker still takes out anything shaped like an email address.
        events.push({
            name: 'search',
            properties: { eventCategory: 'engagement', searchTerm: search, searchType: 'problems' },
        });
    }

    return events;
}
