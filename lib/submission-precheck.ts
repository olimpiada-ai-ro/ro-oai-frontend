/**
 * Checks a submission file in the browser before upload (task T-04), so a malformed file is
 * caught before it uses a submission and an evaluation.
 *
 * The checks follow the problem's evaluation type. For CSV problems the backend also provides
 * the expected row count and IDs, derived from the ground truth without its answers. Every
 * issue can be overridden ("Trimite oricum"), because a custom evaluator may accept more than
 * these checks assume.
 */
export type EvaluationType = 'CSV' | 'TXT' | 'JSON' | 'ZIP' | 'NPY' | 'NPZ';

export type SubmissionFormat = {
    idColumn: string | null;
    rowCount: number;
    ids: string[] | null;
};

export type PrecheckIssue =
    | { code: 'spreadsheet' }
    | { code: 'notUtf8' }
    | { code: 'notZip' }
    | { code: 'notNpy' }
    | { code: 'invalidJson' }
    | { code: 'noRows' }
    | { code: 'semicolonDelimiter' }
    | { code: 'headerLooksLikeData' }
    | { code: 'indexColumn'; column: string }
    | { code: 'duplicateColumns'; column: string }
    | { code: 'raggedRow'; row: number; expected: number; actual: number }
    | { code: 'missingIdColumn'; column: string }
    | { code: 'duplicateIds'; id: string }
    | { code: 'rowCount'; expected: number; actual: number }
    | { code: 'missingIds'; count: number; examples: string }
    | { code: 'unknownIds'; count: number; examples: string }
    | { code: 'emptyValues'; count: number; row: number }
    | { code: 'wrongExtension'; expected: string; actual: string };

/** Above this size only the file's type is checked, to keep the page responsive. */
export const DEEP_CHECK_BYTES = 25 * 1024 * 1024;

const EXTENSIONS: Record<EvaluationType, string> = {
    CSV: 'csv',
    TXT: 'txt',
    JSON: 'json',
    ZIP: 'zip',
    NPY: 'npy',
    NPZ: 'npz',
};

const MISSING_VALUES = new Set(['', 'nan', 'NaN', 'NAN', 'null', 'NULL', 'None', 'NA', 'N/A']);
const EXAMPLE_COUNT = 3;

export function isEvaluationType(value: unknown): value is EvaluationType {
    return typeof value === 'string' && value in EXTENSIONS;
}

/** The file picker's `accept` filter for an evaluation type, or the broad fallback. */
export function submissionAcceptFor(type: EvaluationType | null | undefined, fallback: string) {
    switch (type) {
        case 'CSV':
            return '.csv,text/csv';
        case 'TXT':
            return '.txt,text/plain';
        case 'JSON':
            return '.json,application/json';
        case 'ZIP':
            return '.zip,application/zip,application/x-zip-compressed';
        case 'NPY':
            return '.npy';
        case 'NPZ':
            return '.npz';
        default:
            return fallback;
    }
}

/** Parses RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF; blank lines are skipped. */
export function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let quoted = false;

    for (let index = 0; index < text.length; index++) {
        const character = text[index];
        if (quoted) {
            if (character === '"') {
                if (text[index + 1] === '"') {
                    field += '"';
                    index++;
                } else {
                    quoted = false;
                }
            } else {
                field += character;
            }
        } else if (character === '"' && field === '') {
            quoted = true;
        } else if (character === ',') {
            row.push(field);
            field = '';
        } else if (character === '\n' || character === '\r') {
            if (character === '\r' && text[index + 1] === '\n') index++;
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += character;
        }
    }
    if (field !== '' || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    return rows.filter((candidate) => !(candidate.length === 1 && candidate[0].trim() === ''));
}

function examples(values: Iterable<string>): string {
    return [...values].slice(0, EXAMPLE_COUNT).join(', ');
}

/** A column naming each row's task (ONIA's "subtaskID"), so an id may appear once per task. */
const TASK_COLUMN = /subtask/i;

function countValues(values: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts;
}

function isNumber(value: string): boolean {
    return value.trim() !== '' && Number.isFinite(Number(value));
}

/** The CSV checks, on the decoded text. */
export function checkCsv(text: string, format: SubmissionFormat | null): PrecheckIssue[] {
    const rows = parseCsv(text.replace(/^\uFEFF/, ''));
    if (rows.length === 0) return [{ code: 'noRows' }];

    const header = rows[0].map((cell) => cell.trim());
    if (header.length === 1 && /[;\t]/.test(header[0])) return [{ code: 'semicolonDelimiter' }];

    const data = rows.slice(1);
    const issues: PrecheckIssue[] = [];
    if (header.every(isNumber)) issues.push({ code: 'headerLooksLikeData' });
    if (data.length === 0 && issues.length === 0) return [{ code: 'noRows' }];

    if (header[0] === '' || /^unnamed: ?0$/i.test(header[0])) {
        issues.push({ code: 'indexColumn', column: header[0] || '""' });
    }
    const duplicateColumn = header.find((cell, index) => header.indexOf(cell) !== index);
    if (duplicateColumn !== undefined) {
        issues.push({ code: 'duplicateColumns', column: duplicateColumn });
    }
    const raggedIndex = data.findIndex((cells) => cells.length !== header.length);
    if (raggedIndex >= 0) {
        issues.push({
            code: 'raggedRow',
            row: raggedIndex + 2,
            expected: header.length,
            actual: data[raggedIndex].length,
        });
    }

    const idName = format?.idColumn ?? (/(^|_)id$/i.test(header[0]) ? header[0] : null);
    const idIndex = idName
        ? header.findIndex((cell) => cell.toLowerCase() === idName.toLowerCase())
        : -1;
    if (format?.idColumn && idIndex < 0) {
        issues.push({ code: 'missingIdColumn', column: format.idColumn });
    }

    if (idIndex >= 0) {
        const ids = data.map((cells) => (cells[idIndex] ?? '').trim());

        if (format?.ids) {
            // Compare how often each id occurs, not only whether it occurs: in a file with a row
            // per task, the same id appears once per task, as often as in the ground truth.
            const found = countValues(ids);
            const expected = countValues(format.ids.map((id) => id.trim()));
            const duplicate = ids.find(
                (id) => expected.has(id) && (found.get(id) ?? 0) > (expected.get(id) ?? 0),
            );
            if (duplicate !== undefined) issues.push({ code: 'duplicateIds', id: duplicate });

            const missing = [...expected]
                .filter(([id, count]) => (found.get(id) ?? 0) < count)
                .map(([id]) => id);
            const unknown = [...found.keys()].filter((id) => !expected.has(id));
            if (missing.length > 0) {
                issues.push({
                    code: 'missingIds',
                    count: missing.length,
                    examples: examples(missing),
                });
            }
            if (unknown.length > 0) {
                issues.push({
                    code: 'unknownIds',
                    count: unknown.length,
                    examples: examples(unknown),
                });
            }
        } else if (!TASK_COLUMN.test(header[idIndex])) {
            // Without the ground truth, an id may still repeat once per task. When the id column
            // is the task column itself (ONIA's "subtaskID" first), repeats are expected.
            const taskIndex = header.findIndex(
                (cell, index) => index !== idIndex && TASK_COLUMN.test(cell),
            );
            const keys =
                taskIndex >= 0
                    ? data.map(
                          (cells, row) => `${(cells[taskIndex] ?? '').trim()}\u0000${ids[row]}`,
                      )
                    : ids;
            const seen = new Set<string>();
            const repeated = keys.findIndex((key) =>
                seen.has(key) ? true : (seen.add(key), false),
            );
            if (repeated >= 0) issues.push({ code: 'duplicateIds', id: ids[repeated] });
        }
    }

    if (format && data.length !== format.rowCount) {
        issues.push({ code: 'rowCount', expected: format.rowCount, actual: data.length });
    }

    let emptyCount = 0;
    let firstEmptyRow = 0;
    data.forEach((cells, rowIndex) => {
        for (const cell of cells) {
            if (MISSING_VALUES.has(cell.trim())) {
                emptyCount++;
                if (!firstEmptyRow) firstEmptyRow = rowIndex + 2;
            }
        }
    });
    if (emptyCount > 0) issues.push({ code: 'emptyValues', count: emptyCount, row: firstEmptyRow });

    return issues;
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
    return signature.every((value, index) => bytes[index] === value);
}

const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0];
const NPY_SIGNATURE = [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59];

/** Checks a submission file against the problem's evaluation type and, for CSV, its format. */
export async function precheckSubmission(
    file: File,
    type: EvaluationType | null | undefined,
    format: SubmissionFormat | null = null,
): Promise<PrecheckIssue[]> {
    if (!type || file.size === 0) return [];

    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
    const isZip = startsWith(head, ZIP_SIGNATURE);

    if (
        (type === 'CSV' || type === 'TXT') &&
        (isZip ||
            startsWith(head, OLE_SIGNATURE) ||
            ['xlsx', 'xls', 'ods', 'numbers'].includes(extension))
    ) {
        return [{ code: 'spreadsheet' }];
    }

    const issues: PrecheckIssue[] = [];
    if (extension !== EXTENSIONS[type]) {
        issues.push({
            code: 'wrongExtension',
            expected: EXTENSIONS[type],
            actual: extension || '—',
        });
    }
    if (type === 'ZIP' || type === 'NPZ') {
        if (!isZip) issues.unshift({ code: 'notZip' });
        return issues;
    }
    if (type === 'NPY') {
        if (!startsWith(head, NPY_SIGNATURE)) issues.unshift({ code: 'notNpy' });
        return issues;
    }
    if (file.size > DEEP_CHECK_BYTES) return issues;

    let text: string;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
        return [{ code: 'notUtf8' }, ...issues];
    }

    if (type === 'JSON') {
        try {
            JSON.parse(text);
        } catch {
            issues.unshift({ code: 'invalidJson' });
        }
        return issues;
    }
    if (type === 'CSV') return [...checkCsv(text, format), ...issues];
    return issues;
}
