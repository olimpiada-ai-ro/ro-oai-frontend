'use client';

import { useMemo, type ReactNode } from 'react';
import {
    NextIntlClientProvider,
    useLocale,
    useMessages,
    type AbstractIntlMessages,
} from 'next-intl';

/**
 * Adds a page's message namespaces to those the layout sent with every page (Q-11). A nested
 * provider replaces the messages of the one above it, so the two sets are merged here; the
 * time zone and error handling are inherited.
 */
export function PageMessagesProvider({
    messages,
    children,
}: {
    messages: AbstractIntlMessages;
    children: ReactNode;
}) {
    const locale = useLocale();
    const shared = useMessages();
    const merged = useMemo(() => ({ ...shared, ...messages }), [shared, messages]);

    return (
        <NextIntlClientProvider locale={locale} messages={merged}>
            {children}
        </NextIntlClientProvider>
    );
}
