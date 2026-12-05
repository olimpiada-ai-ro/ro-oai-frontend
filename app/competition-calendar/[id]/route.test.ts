import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock('@/lib/auth', () => ({ getSession: mocks.getSession }));

import { GET } from '@/app/competition-calendar/[id]/route';

const CALENDAR =
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Etapa locală\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';

function request(id: string) {
    return GET(new NextRequest(`https://platform.example.test/competition-calendar/${id}`), {
        params: Promise.resolve({ id }),
    });
}

describe('competition calendar route', () => {
    beforeEach(() => {
        process.env.NEXT_PUBLIC_API_BASE_URL = 'https://api.example.test/';
        mocks.getSession.mockResolvedValue(null);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it('serves the backend calendar as a download', async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(CALENDAR, { status: 200 }));
        vi.stubGlobal('fetch', fetchMock);

        const response = await request('42');

        expect(fetchMock).toHaveBeenCalledWith(
            'https://api.example.test/competitions/42/calendar.ics',
            expect.objectContaining({ cache: 'no-store' }),
        );
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
        expect(response.headers.get('content-disposition')).toBe(
            'attachment; filename="competition-42.ics"',
        );
        expect(response.headers.get('cache-control')).toBe('public, max-age=300');
        expect(await response.text()).toBe(CALENDAR);
    });

    it('passes the session on and keeps the answer private', async () => {
        mocks.getSession.mockResolvedValue({ accessToken: 'token-1' });
        const fetchMock = vi.fn().mockResolvedValue(new Response(CALENDAR, { status: 200 }));
        vi.stubGlobal('fetch', fetchMock);

        const response = await request('7');

        const headers = fetchMock.mock.calls[0][1].headers as Headers;
        expect(headers.get('authorization')).toBe('Bearer token-1');
        expect(response.headers.get('cache-control')).toBe('private, no-store');
    });

    it('answers 404 for bad ids and rounds the student cannot see', async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 403 }));
        vi.stubGlobal('fetch', fetchMock);

        expect((await request('../admin')).status).toBe(404);
        expect((await request('0')).status).toBe(404);
        expect(fetchMock).not.toHaveBeenCalled();
        expect((await request('9')).status).toBe(404);
    });
});
