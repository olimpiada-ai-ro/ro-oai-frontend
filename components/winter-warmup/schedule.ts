export type Language = 'ro' | 'en';

// All four weeks are in Eastern European Standard Time. Use exclusive end times
// so the last second of Sunday still belongs to the round that is ending.
const week = 7 * 24 * 60 * 60 * 1000;
const opening = Date.parse('2026-12-07T00:00:00+02:00');

export const rounds = (
    [
        { id: 37, image: 'snowflake', ro: 'Fulgi de date', en: 'Data Flakes' },
        {
            id: 38,
            image: 'tree',
            ro: 'Laboratorul de sub brad',
            en: 'The Lab Under the Christmas Tree',
        },
        {
            id: 39,
            image: 'gifts',
            ro: 'Operațiunea Cadouri la timp',
            en: 'Operation Gifts on Time',
        },
        { id: 40, image: 'robot', ro: 'Misiunea de la miezul nopții', en: 'The Midnight Mission' },
    ] as const
).map((round, index) => ({
    ...round,
    start: opening + index * week,
    end: opening + (index + 1) * week,
}));

export function currentRound(now: number) {
    const index = rounds.findIndex((round) => now < round.end);
    if (index < 0) return { index: rounds.length - 1, phase: 'finished', deadline: null } as const;
    const { start, end } = rounds[index];
    return now < start
        ? ({ index, phase: 'upcoming', deadline: start } as const)
        : ({ index, phase: 'active', deadline: end } as const);
}

export function competitionPath(locale: Language, index: number) {
    return `/${locale}/competitions/${rounds[index].id}`;
}

export function calendarDate(locale: Language, withYear = false) {
    return new Intl.DateTimeFormat(locale === 'ro' ? 'ro-RO' : 'en-GB', {
        timeZone: 'Europe/Bucharest',
        day: 'numeric',
        month: 'long',
        year: withYear ? 'numeric' : undefined,
    });
}
