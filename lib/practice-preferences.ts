import { fetchApi } from '@/lib/api';

/** How the streak counts (task T-20): days in a row, or Monday-to-Sunday weeks. */
export type StreakMode = 'DAILY' | 'WEEKLY';

/** A student's practice preferences. Mirrors `PracticePreferencesDtos.Preferences`. */
export type PracticePreferences = {
    /** Opted in to the weekly digest email (task T-14). */
    weeklyDigest: boolean;
    /** Whether digests can go out at all on this server. */
    digestAvailable: boolean;
    /** Gets the recap email after a round they took part in (task R-06); on unless turned off. */
    roundRecap: boolean;
    streakMode: StreakMode;
};

export type PracticePreferencesChange = Partial<
    Pick<PracticePreferences, 'weeklyDigest' | 'roundRecap' | 'streakMode'>
>;

function endpoint(): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}/profile/preferences/practice`;
}

/** The recap is on unless turned off, also when a server does not send the field yet. */
function readPreferences(body: unknown): PracticePreferences {
    const preferences = body as PracticePreferences;
    return { ...preferences, roundRecap: preferences.roundRecap !== false };
}

/** The signed-in student's preferences, or null when they cannot be loaded. */
export async function fetchPracticePreferences(): Promise<PracticePreferences | null> {
    try {
        const res = await fetchApi(endpoint());
        return res.ok ? readPreferences(await res.json()) : null;
    } catch (error) {
        console.error('[Practice preferences] Failed to load:', error);
        return null;
    }
}

/** Saves the fields given; returns what is saved now, or null on failure. */
export async function updatePracticePreferences(
    change: PracticePreferencesChange,
): Promise<PracticePreferences | null> {
    try {
        const res = await fetchApi(endpoint(), {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(change),
        });
        return res.ok ? readPreferences(await res.json()) : null;
    } catch (error) {
        console.error('[Practice preferences] Failed to save:', error);
        return null;
    }
}
