import { describe, expect, it } from 'vitest';

import {
    formatTimeLeft,
    getElapsedShare,
    getTimeLeft,
    isLiveNoticeHiddenOn,
    isRunningAt,
    parseDismissedCompetitionIds,
    pickLiveNotice,
    serializeDismissedCompetitionIds,
    stillRunning,
} from '@/lib/live-competitions';

const at = (iso: string) => new Date(iso).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('isRunningAt and stillRunning', () => {
    const round = { startTime: '2026-12-06T22:00:00Z', endTime: '2026-12-13T21:59:59Z' };

    it('counts both ends of the window as running', () => {
        expect(isRunningAt(round, at(round.startTime))).toBe(true);
        expect(isRunningAt(round, at(round.endTime))).toBe(true);
        expect(isRunningAt(round, at(round.startTime) - 1)).toBe(false);
        expect(isRunningAt(round, at(round.endTime) + 1)).toBe(false);
    });

    it('treats unreadable times as not running', () => {
        expect(isRunningAt({ startTime: 'soon', endTime: round.endTime }, at(round.endTime))).toBe(
            false,
        );
    });

    it('drops a competition once the page has outlived it, keeping the order', () => {
        const live = [
            { id: 37, ...round },
            { id: 31, startTime: '2026-08-13T13:25:00Z', endTime: '2026-12-31T21:59:00Z' },
        ];

        expect(stillRunning(live, at('2026-12-09T00:00:00Z')).map(({ id }) => id)).toEqual([
            37, 31,
        ]);
        expect(stillRunning(live, at('2026-12-14T00:00:00Z')).map(({ id }) => id)).toEqual([31]);
        expect(stillRunning(live, at('2027-01-01T00:00:00Z'))).toEqual([]);
    });
});

describe('getTimeLeft', () => {
    const end = '2026-12-13T21:59:59Z';
    const left = (ms: number) => getTimeLeft(end, at(end) - ms);

    it('counts whole days from two days up, never rounding up', () => {
        expect(left(4 * DAY + 21 * HOUR)).toEqual({ value: 4, unit: 'day', closingSoon: false });
        expect(left(2 * DAY)).toEqual({ value: 2, unit: 'day', closingSoon: false });
    });

    it('counts hours under two days', () => {
        expect(left(2 * DAY - 1)).toEqual({ value: 47, unit: 'hour', closingSoon: false });
        expect(left(DAY)).toEqual({ value: 24, unit: 'hour', closingSoon: false });
        expect(left(HOUR)).toEqual({ value: 1, unit: 'hour', closingSoon: true });
    });

    it('marks the last day as closing soon', () => {
        expect(left(DAY - 1)?.closingSoon).toBe(true);
        expect(left(DAY)?.closingSoon).toBe(false);
    });

    it('counts minutes in the last hour, and at least one', () => {
        expect(left(HOUR - 1)).toEqual({ value: 60, unit: 'minute', closingSoon: true });
        expect(left(90_000)).toEqual({ value: 2, unit: 'minute', closingSoon: true });
        expect(left(1)).toEqual({ value: 1, unit: 'minute', closingSoon: true });
    });

    it('has nothing to say once the competition ended or its end is unreadable', () => {
        expect(left(0)).toBeNull();
        expect(left(-DAY)).toBeNull();
        expect(getTimeLeft('whenever', at(end))).toBeNull();
    });
});

describe('formatTimeLeft', () => {
    const end = '2026-12-13T21:59:59Z';

    it('writes the time left in the reader’s language', () => {
        const now = at(end) - (4 * DAY + 21 * HOUR);

        expect(formatTimeLeft('en', end, now)).toBe('in 4 days');
        expect(formatTimeLeft('ro', end, now)).toBe('peste 4 zile');
        expect(formatTimeLeft('de', end, at(end) - 3 * HOUR)).toBe('in 3 Stunden');
    });

    it('follows the language’s own plural rules', () => {
        expect(formatTimeLeft('ro', end, at(end) - 22 * DAY)).toBe('peste 22 de zile');
        expect(formatTimeLeft('en', end, at(end) - 30_000)).toBe('in 1 minute');
    });

    it('falls back to English for a locale the runtime does not know', () => {
        expect(formatTimeLeft('not a locale', end, at(end) - 3 * DAY)).toBe('in 3 days');
    });

    it('returns nothing after the end', () => {
        expect(formatTimeLeft('en', end, at(end) + 1)).toBeNull();
    });
});

describe('getElapsedShare', () => {
    const start = '2026-12-06T22:00:00Z';
    const end = '2026-12-13T22:00:00Z';

    it('grows from 0 at the start to 1 at the end', () => {
        expect(getElapsedShare(start, end, at(start))).toBe(0);
        expect(getElapsedShare(start, end, at(start) + 3.5 * DAY)).toBeCloseTo(0.5, 5);
        expect(getElapsedShare(start, end, at(end))).toBe(1);
    });

    it('stays inside 0 and 1 outside the window', () => {
        expect(getElapsedShare(start, end, at(start) - DAY)).toBe(0);
        expect(getElapsedShare(start, end, at(end) + DAY)).toBe(1);
    });

    it('is 0 for a window that makes no sense', () => {
        expect(getElapsedShare(end, start, at(start))).toBe(0);
        expect(getElapsedShare('x', end, at(start))).toBe(0);
    });
});

describe('the dismissal cookie', () => {
    it('round-trips the dismissed competitions', () => {
        const value = serializeDismissedCompetitionIds([37, 31, 32]);

        expect(value).toBe('37.31.32');
        expect(parseDismissedCompetitionIds(value)).toEqual([37, 31, 32]);
    });

    it('ignores anything that is not a competition id', () => {
        expect(parseDismissedCompetitionIds('37.abc.-4.1e3.32. .99999999999999999999')).toEqual([
            37, 32,
        ]);
        expect(parseDismissedCompetitionIds('<script>')).toEqual([]);
        expect(parseDismissedCompetitionIds('%E0%A4%A')).toEqual([]);
        expect(parseDismissedCompetitionIds(undefined)).toEqual([]);
        expect(parseDismissedCompetitionIds('')).toEqual([]);
    });

    it('reads an encoded value and drops repeats', () => {
        expect(parseDismissedCompetitionIds('37%2E31')).toEqual([37, 31]);
        expect(parseDismissedCompetitionIds('37.37.31')).toEqual([37, 31]);
        expect(serializeDismissedCompetitionIds([37, 37, -1, 1.5, 31])).toBe('37.31');
    });

    it('keeps the cookie small however long the reader stays', () => {
        const many = Array.from({ length: 500 }, (_, index) => index + 1);

        expect(serializeDismissedCompetitionIds(many).split('.')).toHaveLength(40);
        expect(parseDismissedCompetitionIds(many.join('.'))).toHaveLength(40);
    });
});

describe('pickLiveNotice', () => {
    const live = [{ id: 37 }, { id: 31 }, { id: 32 }];

    it('names the first running competition and counts the others', () => {
        expect(pickLiveNotice(live, [])).toEqual({ competition: { id: 37 }, others: 2 });
        expect(pickLiveNotice([{ id: 37 }], [])).toEqual({ competition: { id: 37 }, others: 0 });
    });

    it('stays closed while only competitions the reader closed it for run', () => {
        expect(pickLiveNotice(live, [37, 31, 32])).toBeNull();
        expect(pickLiveNotice(live, [32, 31, 37, 5])).toBeNull();
    });

    it('returns for a competition that started after the reader closed it', () => {
        expect(pickLiveNotice([{ id: 38 }, ...live], [37, 31, 32])).toEqual({
            competition: { id: 38 },
            others: 3,
        });
    });

    it('shows nothing when nothing runs', () => {
        expect(pickLiveNotice([], [])).toBeNull();
    });
});

describe('isLiveNoticeHiddenOn', () => {
    it('stays away from the competitions pages, which show the same themselves', () => {
        expect(isLiveNoticeHiddenOn('/competitions')).toBe(true);
        expect(isLiveNoticeHiddenOn('/competitions/37')).toBe(true);
        expect(isLiveNoticeHiddenOn('/competitions/37/join')).toBe(true);
    });

    it('stays away from sign-in, confirmation and unsubscribe steps', () => {
        for (const route of [
            '/login',
            '/logout',
            '/profile/confirm',
            '/disabled',
            '/unsubscribe/success',
            '/competition-invitations/accept',
        ]) {
            expect(isLiveNoticeHiddenOn(route), route).toBe(true);
        }
    });

    it('shows everywhere else', () => {
        for (const route of [
            '/',
            '/problems',
            '/problems/374',
            '/articles/un-articol',
            '/leaderboard',
            '/profile/ana',
            '/competition-series/1',
            '/competitionsx',
            '/my-competitions',
        ]) {
            expect(isLiveNoticeHiddenOn(route), route).toBe(false);
        }
    });
});
