/**
 * The ONIA 2027 stages, for the home page countdown (task T-01).
 *
 * The official calendar (olimpiada-ai.ro/ro/calendar) only gives months so far. Exact start
 * times come from the server-only ONIA_STAGE_DATES setting, e.g.
 * "local=2027-01-23T09:00:00+02:00,county=2027-03-13T09:00:00+02:00". Until a stage has a
 * date, the home page shows its month instead of a day count.
 */
export type OniaStageKey = 'local' | 'county' | 'national';

export const ONIA_SEASON = 2027;

export const ONIA_STAGES: ReadonlyArray<{ key: OniaStageKey; month: string }> = [
    { key: 'local', month: '2027-01' },
    { key: 'county', month: '2027-03' },
    { key: 'national', month: '2027-04' },
];

export type UpcomingOniaStage = {
    key: OniaStageKey;
    /** The first day of the stage's month, in UTC. */
    month: Date;
    startsAt: Date | null;
    /** Calendar days until the start in Romanian time, when it is known; 0 on the day itself. */
    daysLeft: number | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const ROMANIAN_DATE = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

/** The day number of a moment's calendar date in Romania. */
function romanianDay(date: Date): number {
    const [year, month, day] = ROMANIAN_DATE.format(date).split('-').map(Number);
    return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function parseOniaStageDates(value: string | null | undefined): Map<OniaStageKey, Date> {
    const dates = new Map<OniaStageKey, Date>();
    for (const entry of value?.split(',') ?? []) {
        const separator = entry.indexOf('=');
        if (separator < 0) continue;
        const key = entry.slice(0, separator).trim() as OniaStageKey;
        const date = new Date(entry.slice(separator + 1).trim());
        if (ONIA_STAGES.some((stage) => stage.key === key) && !Number.isNaN(date.getTime())) {
            dates.set(key, date);
        }
    }
    return dates;
}

function monthStart(month: string): Date {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(Date.UTC(year, monthNumber - 1, 1));
}

function monthEnd(month: string): Date {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(Date.UTC(year, monthNumber, 1));
}

/** The next stage that has not started yet, or null once the national stage has begun. */
export function getUpcomingOniaStage(
    now: Date,
    dates: Map<OniaStageKey, Date> = new Map(),
): UpcomingOniaStage | null {
    for (const stage of ONIA_STAGES) {
        const startsAt = dates.get(stage.key) ?? null;
        if (startsAt) {
            if (startsAt.getTime() <= now.getTime()) continue;
            return {
                key: stage.key,
                month: monthStart(stage.month),
                startsAt,
                daysLeft: romanianDay(startsAt) - romanianDay(now),
            };
        }
        if (monthEnd(stage.month).getTime() > now.getTime()) {
            return {
                key: stage.key,
                month: monthStart(stage.month),
                startsAt: null,
                daysLeft: null,
            };
        }
    }
    return null;
}
