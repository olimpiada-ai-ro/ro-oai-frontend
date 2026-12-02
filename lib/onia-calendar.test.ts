import { describe, expect, it } from 'vitest';

import { getUpcomingOniaStage, parseOniaStageDates } from '@/lib/onia-calendar';

describe('ONIA calendar', () => {
    it('shows the month of the next stage while its date is unknown', () => {
        expect(getUpcomingOniaStage(new Date('2026-12-02T10:00:00Z'))).toEqual({
            key: 'local',
            month: new Date('2027-01-01T00:00:00Z'),
            startsAt: null,
            daysLeft: null,
        });
        // The local stage month is still current until it ends.
        expect(getUpcomingOniaStage(new Date('2027-01-31T20:00:00Z'))?.key).toBe('local');
        expect(getUpcomingOniaStage(new Date('2027-02-15T10:00:00Z'))?.key).toBe('county');
        expect(getUpcomingOniaStage(new Date('2027-05-01T10:00:00Z'))).toBeNull();
    });

    it('counts calendar days in Romanian time once the date is set', () => {
        const dates = parseOniaStageDates(
            ' local=2027-01-23T09:00:00+02:00 , county=not-a-date, unknown=2027-02-01T09:00:00Z',
        );
        expect([...dates.keys()]).toEqual(['local']);

        const upcoming = getUpcomingOniaStage(new Date('2026-12-02T10:00:00Z'), dates);
        expect(upcoming).toMatchObject({ key: 'local', daysLeft: 52 });
        // 23:30 the evening before is "tomorrow", not "today".
        expect(getUpcomingOniaStage(new Date('2027-01-22T21:30:00Z'), dates)?.daysLeft).toBe(1);
        expect(getUpcomingOniaStage(new Date('2027-01-23T05:00:00Z'), dates)?.daysLeft).toBe(0);
        // Once it has started, the next stage is next.
        expect(getUpcomingOniaStage(new Date('2027-01-23T09:30:00Z'), dates)?.key).toBe('county');
    });
});
