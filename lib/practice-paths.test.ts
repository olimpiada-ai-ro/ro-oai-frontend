import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    ACADEMY_PYTHON_URL,
    getPracticePaths,
    parseFirstProblemId,
    savePracticeLevel,
} from '@/lib/practice-paths';

describe('practice paths', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each([
        ['ro', '/ro/cursuri/python-start'],
        ['en', '/en/courses/python-start'],
        ['fr', '/en/courses/python-start'],
    ])('links directly to the Academy course for %s', (locale, path) => {
        expect(getPracticePaths(null, locale)[0].secondary.href).toBe(
            'https://ai-academia.ro' + path,
        );
    });

    it('parses only a positive whole problem id', () => {
        expect(parseFirstProblemId(' 371 ')).toBe(371);
        for (const value of [undefined, null, '', '0', '-4', '3.5', 'abc', '12;drop']) {
            expect(parseFirstProblemId(value)).toBeNull();
        }
    });

    it('sends beginners to Problem 0, with the Academy for Python first', () => {
        const [beginner, intermediate, advanced] = getPracticePaths(371);

        expect(beginner).toMatchObject({
            level: 'BEGINNER',
            primary: { kind: 'firstProblem', href: '/problems/371', external: false },
            secondary: { kind: 'academyPython', href: ACADEMY_PYTHON_URL, external: true },
        });
        expect(intermediate.primary.href).toBe('/problem-sets/onia-2026-etapa-locala');
        expect(advanced.primary.href).toBe('/competitions/28');
        expect(advanced.secondary.href).toBe('/roadmap/programa');
    });

    it('falls back to the easy problems until Problem 0 is published', () => {
        expect(getPracticePaths(null)[0].primary).toEqual({
            kind: 'easyProblems',
            href: '/problems?difficulty=Easy',
            external: false,
        });
    });

    it('saves the level on the profile and never throws', async () => {
        vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test/');
        const request = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));

        await expect(savePracticeLevel('ADVANCED', request)).resolves.toBe(true);
        expect(request).toHaveBeenCalledWith('https://api.example.test/profile/practice-level', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ practiceLevel: 'ADVANCED' }),
        });

        request.mockRejectedValueOnce(new TypeError('offline'));
        await expect(savePracticeLevel('BEGINNER', request)).resolves.toBe(false);
    });
});
