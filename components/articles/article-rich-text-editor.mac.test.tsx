import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { ArticleRichTextEditorClient } from '@/components/articles/article-rich-text-editor.client';
import en from '@/locales/en.json';

// The editor asks for the system once, while it is loaded: a Mac needs a test file of its own.
vi.hoisted(() => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
    Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    });
});

/** Presses the keys that the name of a button ends with, such as "⇧⌘Z". */
function pressKeysOf(button: RegExp, area: HTMLElement) {
    const name = screen.getByRole('radio', { name: button }).getAttribute('aria-label') ?? '';
    const keys = name.split(' ').at(-1) ?? '';
    fireEvent.keyDown(area, {
        key: keys.at(-1)?.toLowerCase(),
        metaKey: keys.includes('⌘'),
        shiftKey: keys.includes('⇧'),
    });
}

it('names the keys that really undo and redo on a Mac', async () => {
    const props = {
        onChange: vi.fn(),
        imageUploadHandler: vi.fn(),
        labelId: 'mac-body',
        placeholder: 'Write',
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale="en" messages={en}>
            {children}
        </NextIntlClientProvider>
    );
    const { container, rerender } = render(
        <ArticleRichTextEditorClient {...props} markdown="A" />,
        { wrapper },
    );
    const area = await waitFor(() => {
        const element = container.querySelector<HTMLElement>('[contenteditable="true"]');
        expect(element).toHaveTextContent(/^A$/);
        return element as HTMLElement;
    });
    rerender(<ArticleRichTextEditorClient {...props} markdown="B" />);
    await waitFor(() => expect(area).toHaveTextContent(/^B$/));

    pressKeysOf(/^Undo/, area);
    await waitFor(() => expect(area).toHaveTextContent(/^A$/));
    pressKeysOf(/^Redo/, area);
    await waitFor(() => expect(area).toHaveTextContent(/^B$/));
});
