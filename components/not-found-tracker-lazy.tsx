'use client';

import dynamic from 'next/dynamic';

// Every page preloads the not-found boundary, so its tracker (and the analytics system behind
// it) loads only when a not-found page is actually shown (Q-11).
const NotFoundTracker = dynamic(
    () => import('@/components/not-found-tracker').then((m) => m.NotFoundTracker),
    { ssr: false },
);

export function LazyNotFoundTracker() {
    return <NotFoundTracker />;
}
