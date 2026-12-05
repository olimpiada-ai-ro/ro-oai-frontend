import { NextRequest, NextResponse } from 'next/server';

import { getSession } from '@/lib/auth';

const SAFE_ID = /^[1-9][0-9]{0,17}$/;

function errorResponse(status: number): NextResponse {
    const response = new NextResponse(null, { status });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
}

/**
 * A competition as a calendar file (task T-13), served from the site's own address so
 * that the links in reminder emails and on the competition page stay on it. A signed-in
 * student also gets the private rounds they can see.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!SAFE_ID.test(id)) return errorResponse(404);
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!baseUrl) return errorResponse(503);

    let accessToken: string | undefined;
    try {
        accessToken = (await getSession())?.accessToken;
    } catch {
        // Public rounds need no session.
    }
    const headers = new Headers({ accept: 'text/calendar' });
    if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);

    let backend: Response;
    try {
        backend = await fetch(`${baseUrl.replace(/\/$/, '')}/competitions/${id}/calendar.ics`, {
            headers,
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        return errorResponse(503);
    }
    if (!backend.ok) return errorResponse(backend.status >= 500 ? 503 : 404);

    return new NextResponse(await backend.text(), {
        status: 200,
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': `attachment; filename="competition-${id}.ics"`,
            'Cache-Control': accessToken ? 'private, no-store' : 'public, max-age=300',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}
