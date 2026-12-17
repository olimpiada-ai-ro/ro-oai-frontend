const MAX_COMPETITION_ID = '9223372036854775807';

export function isValidCompetitionId(id: string): boolean {
    // Keep IDs as strings so validation preserves the backend's full positive Long range.
    return (
        /^[1-9][0-9]*$/.test(id) &&
        (id.length < MAX_COMPETITION_ID.length ||
            (id.length === MAX_COMPETITION_ID.length && id <= MAX_COMPETITION_ID))
    );
}
