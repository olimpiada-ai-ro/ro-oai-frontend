// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from '@sentry/nextjs';

import { scrubOrDropSensitiveEvent, scrubSensitiveValues } from '@/lib/monitoring/sensitive-data';

const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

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
