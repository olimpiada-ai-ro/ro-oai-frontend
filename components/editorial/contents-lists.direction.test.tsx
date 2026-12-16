import { DirectionProvider } from '@radix-ui/react-direction';
import { cleanup, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { ArticleContent } from '@/components/articles/article-content';
import { EditorialContent } from '@/components/editorial/editorial-content';
import messages from '@/locales/ar.json';

// An editorial in Romanian, with one section in Arabic, as the Arabic site shows it.
const html = '<h2>Rezultatul?</h2><p>Scorul este 0,91.</p><h2>هل نستخدم ResNet؟</h2><p>نعم.</p>';

describe.each([
    ['a round’s editorial', <EditorialContent key="editorial" content={html} />],
    ['an article', <ArticleContent key="article" html={html} language="ro" />],
] as Array<[string, ReactElement]>)('the contents of %s', (_, content) => {
    afterEach(cleanup);

    it('names each section in the direction of its own words', () => {
        render(
            <NextIntlClientProvider locale="ar" messages={messages} timeZone="UTC">
                <DirectionProvider dir="rtl">{content}</DirectionProvider>
            </NextIntlClientProvider>,
        );
        const contents = within(screen.getByRole('navigation'));
        // Without it the page shows "?Rezultatul".
        expect(contents.getByText('Rezultatul?').dir).toBe('ltr');
        expect(contents.getByText('هل نستخدم ResNet؟').dir).toBe('rtl');
    });
});
