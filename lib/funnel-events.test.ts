import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getSession: vi.fn(),
    fetch: vi.fn(),
}));

vi.mock('next-auth/react', () => ({
    getSession: mocks.getSession,
}));

import { reportDatasetDownload } from '@/lib/funnel-events';

describe('reportDatasetDownload', () => {
    beforeEach(() => {
        mocks.getSession.mockReset();
        mocks.fetch.mockReset();
        vi.stubGlobal('fetch', mocks.fetch);
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test/');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it('reports the download for the signed-in account', async () => {
        mocks.getSession.mockResolvedValue({ accessToken: 'access-1' });
        mocks.fetch.mockResolvedValue(new Response(null, { status: 204 }));

        await reportDatasetDownload(42);

        expect(mocks.getSession).toHaveBeenCalledWith({ broadcast: false });
        expect(mocks.fetch).toHaveBeenCalledOnce();
        expect(mocks.fetch).toHaveBeenCalledWith(
            'https://api.example.test/problems/42/dataset-downloads',
            expect.objectContaining({
                method: 'POST',
                headers: { Authorization: 'Bearer access-1' },
            }),
        );
    });

    it('reports nothing for anonymous visitors', async () => {
        mocks.getSession.mockResolvedValue(null);

        await reportDatasetDownload(42);

        expect(mocks.fetch).not.toHaveBeenCalled();
    });

    it('never throws when the session or the request fails', async () => {
        mocks.getSession.mockRejectedValueOnce(new Error('session unavailable'));
        await expect(reportDatasetDownload(42)).resolves.toBeUndefined();

        mocks.getSession.mockResolvedValue({ accessToken: 'access-1' });
        mocks.fetch.mockRejectedValue(new TypeError('network down'));
        await expect(reportDatasetDownload(42)).resolves.toBeUndefined();
    });

    it('does nothing when the API address is not configured', async () => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');

        await reportDatasetDownload(42);

        expect(mocks.getSession).not.toHaveBeenCalled();
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
});
