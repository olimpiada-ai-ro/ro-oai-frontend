import { getCanonicalUrl } from '@/lib/seo/canonical';
import { rounds, type Language } from './schedule';

function stamp(time: number) {
    return new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

// Keep the event and its return link in the language selected on the landing page.
export function calendarLink(locale: Language, index: number, now: number) {
    const round = rounds[index];
    const url = getCanonicalUrl(`/competitions/${round.id}`, locale);
    const event = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ONIA//Winter Warmup 2026//' + locale.toUpperCase(),
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        `UID:winter-warmup-2026-${index + 1}@olimpiada-ai.ro`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${stamp(round.start)}`,
        `DTEND:${stamp(round.end)}`,
        `SUMMARY:ONIA Winter-Warmup · ${round[locale]}`,
        locale === 'ro'
            ? 'DESCRIPTION:Trimite soluțiile până duminică la 23:59 (ora României).'
            : 'DESCRIPTION:Submit your solutions by Sunday 23:59 (UTC+2).',
        `URL:${url}`,
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ].join('\r\n');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(event);
}
