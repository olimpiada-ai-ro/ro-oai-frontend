// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from '@sentry/nextjs';

import { scrubOrDropSensitiveEvent, scrubSensitiveValues } from '@/lib/monitoring/sensitive-data';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
    dsn,
    enabled: Boolean(dsn),

    // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
    tracesSampleRate: 0.1,
    integrations: [
        Sentry.consoleLoggingIntegration({
            levels: ['log', 'warn', 'error'],
        }),
    ],

    dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
    },
    beforeSend: scrubOrDropSensitiveEvent,
    beforeSendTransaction: scrubOrDropSensitiveEvent,
    beforeBreadcrumb: (breadcrumb) => scrubSensitiveValues(breadcrumb),
    beforeSendLog: (log) => scrubSensitiveValues(log),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
