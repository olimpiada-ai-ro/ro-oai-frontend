import type { ReactNode } from 'react';
import { getLocale, getMessages } from 'next-intl/server';

import { PageMessagesProvider } from '@/components/page-messages-provider';
import { pickMessages, type MessageNamespace } from '@/lib/message-namespaces';

type RouteProps = { params?: Promise<{ locale?: string }> };

/**
 * A page or nested layout that sends the browser the message namespaces its client components
 * use, besides those the locale layout sends with every page (Q-11):
 *
 *     export default withMessages(['problems'], ProblemsPage);
 *
 * lib/message-namespaces.test.ts checks each list against the components the route renders.
 */
export function withMessages<Props extends object>(
    namespaces: readonly MessageNamespace[],
    Route: (props: Props) => ReactNode | Promise<ReactNode>,
) {
    async function WithMessages(props: Props) {
        // The locale from the route, so that pages rendered ahead of time stay static.
        const locale = (await (props as RouteProps).params)?.locale ?? (await getLocale());
        const messages = await getMessages({ locale });

        return (
            <PageMessagesProvider messages={pickMessages(messages, namespaces)}>
                <Route {...props} />
            </PageMessagesProvider>
        );
    }

    return WithMessages;
}
