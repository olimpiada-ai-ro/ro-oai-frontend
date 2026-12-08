import { describe, expect, it } from 'vitest';

import enMessages from '@/locales/en.json';
import roMessages from '@/locales/ro.json';
import { getLiveNoticeLabels } from '@/lib/live-notice-labels';

describe('getLiveNoticeLabels', () => {
    it('reads the notice’s texts from the Romanian messages', () => {
        expect(getLiveNoticeLabels(roMessages)).toEqual({
            region: 'În desfășurare acum',
            badge: 'În desfășurare',
            ends: 'Se termină',
            join: 'Înscrie-te la competiție',
            continue: 'Continuă',
            viewAll: 'Vezi toate competițiile',
            close: 'Închide',
        });
    });

    it('reads them from the English messages', () => {
        expect(getLiveNoticeLabels(enMessages)).toEqual({
            region: 'Happening now',
            badge: 'Live',
            ends: 'Ends',
            join: 'Join competition',
            continue: 'Continue',
            viewAll: 'View all competitions',
            close: 'Close',
        });
    });

    it('falls back to English for a text that is missing or empty', () => {
        const labels = getLiveNoticeLabels({
            competitions: { live: { title: '  ' }, dates: 'not an object' },
            common: { close: 'Schließen' },
        });

        expect(labels.region).toBe('Happening now');
        expect(labels.ends).toBe('Ends');
        expect(labels.close).toBe('Schließen');
    });

    it('survives messages that are not there at all', () => {
        expect(getLiveNoticeLabels(undefined).join).toBe('Join competition');
        expect(getLiveNoticeLabels(null).badge).toBe('Live');
    });
});
