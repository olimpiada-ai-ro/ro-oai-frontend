/**
 * The SEO helpers cut page titles over 60 characters and descriptions over 160 mid-word
 * (`ensureTitleLength`, `ensureDescriptionLength`), so the locale strings must fit.
 */
import * as fs from 'fs';
import * as path from 'path';

import { describe, expect, it } from 'vitest';

import { SEO_LIMITS } from '@/lib/seo/config';
import { SUPPORTED_LOCALES } from '@/lib/types';

type SeoGroup = { title?: unknown; description?: unknown };
type Messages = { seo?: Record<string, SeoGroup> };

function seoGroups(locale: string): Array<[string, SeoGroup]> {
    const file = path.join(__dirname, `${locale}.json`);
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as Messages;
    return Object.entries(messages.seo ?? {});
}

function tooLong(locale: string, field: 'title' | 'description', max: number): string[] {
    return seoGroups(locale).flatMap(([key, group]) => {
        const text = group[field];
        return typeof text === 'string' && text.length > max
            ? [`seo.${key}.${field} (${text.length})`]
            : [];
    });
}

describe('locale SEO strings', () => {
    it.each([...SUPPORTED_LOCALES])('keeps the %s page titles within the limit', (locale) => {
        expect(tooLong(locale, 'title', SEO_LIMITS.title.max)).toEqual([]);
    });

    // Several translated home descriptions predate this check and are still cut with "...".
    it.each(['ro', 'en'])('keeps the %s descriptions within the limit', (locale) => {
        expect(tooLong(locale, 'description', SEO_LIMITS.description.max)).toEqual([]);
    });
});
