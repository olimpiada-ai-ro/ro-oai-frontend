// @vitest-environment jsdom
import { readFileSync } from 'node:fs';

import { cleanup, render, screen } from '@testing-library/react';
import { ScrollText } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/platform-fonts', () => ({
    platformSans: { className: '', variable: '' },
    platformDisplay: { className: '', variable: '' },
}));

import { LegalDocumentShell } from './legal-document-shell';
import { PrivacyEN } from './privacy-en';
import { PrivacyRO } from './privacy-ro';
import { TermsEN } from './terms-en';
import { TermsRO } from './terms-ro';

/** The styles of an Arabic page, and the one class of Tailwind's that this is about. */
const styles = `.text-start { text-align: start }\n${readFileSync('app/globals.css', 'utf8')}`;

describe('a legal document', () => {
    afterEach(() => {
        cleanup();
        document.head.innerHTML = '';
        document.documentElement.removeAttribute('dir');
    });

    it.each([
        ['terms', <TermsEN key="terms" privacyHref="/ar/privacy" />, '1. Acceptance of Terms'],
        ['privacy policy', <PrivacyEN key="privacy" />, '1. Introduction'],
    ])('reads from the left in English on the Arabic site: the %s', (_, text, heading) => {
        const style = document.createElement('style');
        style.textContent = styles;
        document.head.append(style);
        document.documentElement.dir = 'rtl';

        render(
            <LegalDocumentShell
                title="الشروط والأحكام"
                description="القواعد الواضحة."
                eyebrow="قواعد المنصة"
                icon={ScrollText}
                contentLanguage="en"
                englishNotice="هذه الوثيقة متاحة بالإنجليزية."
            >
                {text}
            </LegalDocumentShell>,
        );

        // "1." stands before the words and the full stop after them, not the other way round.
        const part = getComputedStyle(screen.getByRole('heading', { name: heading }));
        expect(part.direction).toBe('ltr');
        expect(part.textAlign).toBe('start');

        // What is around it is in Arabic.
        const notice = getComputedStyle(screen.getByText('هذه الوثيقة متاحة بالإنجليزية.'));
        expect(notice.direction).toBe('rtl');
        expect(notice.textAlign).toBe('right');
    });

    it.each([
        ['terms', <TermsRO key="terms" privacyHref="/ro/privacy" />],
        ['privacy policy', <PrivacyRO key="privacy" />],
    ])('names its language and its direction in Romanian: the %s', (_, text) => {
        render(
            <LegalDocumentShell
                title="Titlu"
                description="Descriere"
                eyebrow="Reguli"
                icon={ScrollText}
                contentLanguage="ro"
                englishNotice={null}
            >
                {text}
            </LegalDocumentShell>,
        );
        const article = screen.getByRole('article');
        expect(article.lang).toBe('ro');
        expect(article.dir).toBe('ltr');
    });
});
