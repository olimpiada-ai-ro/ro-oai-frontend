/**
 * Explains common evaluator failures in the student's language (task T-04, UX-06). The raw
 * message and logs stay available below the explanation.
 */
export type EvaluationHint =
    | { key: 'indexColumn' }
    | { key: 'missingColumn'; column: string }
    | { key: 'emptyFile' }
    | { key: 'encoding' }
    | { key: 'tooLarge' }
    | { key: 'zip' }
    | { key: 'csvFormat' }
    | { key: 'nonNumeric' }
    | { key: 'rowCount' }
    | { key: 'nan' }
    | { key: 'duplicates' }
    | { key: 'timeout' };

const RULES: Array<[RegExp, (match: RegExpMatchArray) => EvaluationHint]> = [
    [/Unnamed: ?0/, () => ({ key: 'indexColumn' })],
    [/KeyError: ['"]([^'"]{1,80})['"]/, (match) => ({ key: 'missingColumn', column: match[1] })],
    [
        /CSV data is empty|Empty prediction data|contains no prediction/i,
        () => ({ key: 'emptyFile' }),
    ],
    [
        /decode predictions data as UTF-8|UnicodeDecodeError|codec can't decode/i,
        () => ({ key: 'encoding' }),
    ],
    [/Predictions exceed the \d+ ?MB limit/i, () => ({ key: 'tooLarge' })],
    [/Invalid or corrupted ZIP|ZIP file contains no files|BadZipFile/i, () => ({ key: 'zip' })],
    [/Error tokenizing data|Expected \d+ fields|ParserError/i, () => ({ key: 'csvFormat' })],
    [
        /could not convert string to float|invalid literal for int|Unable to parse string/i,
        () => ({ key: 'nonNumeric' }),
    ],
    [
        /Length mismatch|inconsistent numbers of samples|could not be broadcast|Lengths must match/i,
        () => ({ key: 'rowCount' }),
    ],
    [/Input contains NaN|contains NaN/i, () => ({ key: 'nan' })],
    [/duplicate/i, () => ({ key: 'duplicates' })],
    [/timed? ?out|TimeoutError/i, () => ({ key: 'timeout' })],
];

/** The first matching explanation for an evaluation's message and error log, if any. */
export function explainEvaluationError(
    message: string | null | undefined,
    stderr: string | null | undefined,
): EvaluationHint | null {
    const text = [message, stderr].filter(Boolean).join('\n');
    if (!text) return null;
    for (const [pattern, toHint] of RULES) {
        const match = text.match(pattern);
        if (match) return toHint(match);
    }
    return null;
}
