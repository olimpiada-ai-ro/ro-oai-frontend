/** The texts of the notice under the header, resolved on the server from the messages. */
export type LiveNoticeLabels = {
    /** Names the notice for assistive technology: "Happening now". */
    region: string;
    /** The short mark beside the dot: "Live". */
    badge: string;
    /** "Ends"; the relative time follows it. */
    ends: string;
    join: string;
    continue: string;
    /** Names the link to the other running competitions. */
    viewAll: string;
    close: string;
};

const FALLBACK: LiveNoticeLabels = {
    region: 'Happening now',
    badge: 'Live',
    ends: 'Ends',
    join: 'Join competition',
    continue: 'Continue',
    viewAll: 'View all competitions',
    close: 'Close',
};

function read(messages: unknown, path: readonly string[], fallback: string): string {
    let current: unknown = messages;

    for (const key of path) {
        if (current === null || typeof current !== 'object') return fallback;
        current = (current as Record<string, unknown>)[key];
    }

    return typeof current === 'string' && current.trim() ? current : fallback;
}

/**
 * Picks the notice's texts from a locale's messages. The notice sits in the layout, whose
 * client components get only the shared namespaces; reading these few strings here keeps
 * the whole `competitions` namespace out of every page.
 */
export function getLiveNoticeLabels(messages: unknown): LiveNoticeLabels {
    return {
        region: read(messages, ['competitions', 'live', 'title'], FALLBACK.region),
        badge: read(messages, ['competitionMode', 'badge'], FALLBACK.badge),
        ends: read(messages, ['competitions', 'dates', 'ends'], FALLBACK.ends),
        join: read(messages, ['competitions', 'details', 'join'], FALLBACK.join),
        continue: read(messages, ['common', 'continue'], FALLBACK.continue),
        viewAll: read(messages, ['competitions', 'home', 'viewAll'], FALLBACK.viewAll),
        close: read(messages, ['common', 'close'], FALLBACK.close),
    };
}
