import { describe, expect, it } from 'vitest';

import {
    parseCsv,
    precheckSubmission,
    submissionAcceptFor,
    type EvaluationType,
    type SubmissionFormat,
} from '@/lib/submission-precheck';

const FORMAT: SubmissionFormat = { idColumn: 'id', rowCount: 4, ids: ['1', '2', '3', '4'] };
const VALID = 'id,label\n1,0\n2,1\n3,0\n4,1\n';

function file(name: string, content: string | number[]): File {
    const body = typeof content === 'string' ? content : new Uint8Array(content);
    return new File([body], name);
}

const ZIP_BYTES = [0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00];
const NPY_BYTES = [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 0x01, 0x00];

describe('submission precheck', () => {
    it('limits the file picker to the evaluation type', () => {
        expect(submissionAcceptFor('CSV', '*/*')).toBe('.csv,text/csv');
        expect(submissionAcceptFor('NPZ', '*/*')).toBe('.npz');
        expect(submissionAcceptFor(null, '*/*')).toBe('*/*');
    });

    it('parses quoted fields, doubled quotes, CRLF and blank lines', () => {
        expect(parseCsv('id,text\r\n1,"a, ""b"""\r\n\r\n2,c')).toEqual([
            ['id', 'text'],
            ['1', 'a, "b"'],
            ['2', 'c'],
        ]);
    });

    it.each([
        ['a plain CSV', VALID],
        ['a CSV with a BOM and CRLF line ends', `\uFEFF${VALID.replaceAll('\n', '\r\n')}`],
        ['a CSV with quoted values', 'id,label\n"1","0"\n"2","1"\n"3","0"\n"4","1"\n'],
    ])('accepts %s', async (_, content) => {
        await expect(
            precheckSubmission(file('submission.csv', content), 'CSV', FORMAT),
        ).resolves.toEqual([]);
    });

    it('accepts valid files of the other types', async () => {
        await expect(precheckSubmission(file('s.zip', ZIP_BYTES), 'ZIP')).resolves.toEqual([]);
        await expect(precheckSubmission(file('s.npy', NPY_BYTES), 'NPY')).resolves.toEqual([]);
        await expect(precheckSubmission(file('s.json', '{"a": [1, 2]}'), 'JSON')).resolves.toEqual(
            [],
        );
    });

    it('explains what is wrong with a typical malformed CSV', async () => {
        const issues = await precheckSubmission(
            file('submission.csv', ',id,label\n0,1,0\n1,2,1\n2,2,0\n'),
            'CSV',
            FORMAT,
        );
        expect(issues).toEqual(
            expect.arrayContaining([
                { code: 'indexColumn', column: '""' },
                { code: 'duplicateIds', id: '2' },
                { code: 'missingIds', count: 2, examples: '3, 4' },
                { code: 'rowCount', expected: 4, actual: 3 },
            ]),
        );
    });

    // T-04 is done when the pre-check catches at least 90% of malformed uploads.
    const MALFORMED: Array<[string, File, EvaluationType]> = [
        ['semicolon delimiter', file('s.csv', 'id;label\n1;0\n2;1\n3;0\n4;1\n'), 'CSV'],
        ['tab delimiter', file('s.csv', 'id\tlabel\n1\t0\n2\t1\n3\t0\n4\t1\n'), 'CSV'],
        ['pandas index column', file('s.csv', ',id,label\n0,1,0\n1,2,1\n2,3,0\n3,4,1\n'), 'CSV'],
        [
            '"Unnamed: 0" column',
            file('s.csv', 'Unnamed: 0,id,label\n0,1,0\n1,2,1\n2,3,0\n3,4,1\n'),
            'CSV',
        ],
        ['no header row', file('s.csv', '1,0\n2,1\n3,0\n4,1\n'), 'CSV'],
        ['a missing row', file('s.csv', 'id,label\n1,0\n2,1\n3,0\n'), 'CSV'],
        ['extra rows', file('s.csv', `${VALID}5,1\n6,0\n`), 'CSV'],
        ['duplicate IDs', file('s.csv', 'id,label\n1,0\n1,1\n3,0\n4,1\n'), 'CSV'],
        ['train-set IDs', file('s.csv', 'id,label\n11,0\n12,1\n13,0\n14,1\n'), 'CSV'],
        ['NaN values', file('s.csv', 'id,label\n1,0\n2,nan\n3,0\n4,1\n'), 'CSV'],
        ['empty values', file('s.csv', 'id,label\n1,0\n2,\n3,0\n4,1\n'), 'CSV'],
        ['a ragged row', file('s.csv', 'id,label\n1,0\n2,1,1\n3,0\n4,1\n'), 'CSV'],
        ['an xlsx renamed to .csv', file('s.csv', ZIP_BYTES), 'CSV'],
        ['a legacy .xls', file('s.xls', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), 'CSV'],
        [
            'Windows-1250 text',
            file('s.csv', [...'id,eticheta\n1,'].map((c) => c.charCodeAt(0)).concat([0xba, 0x0a])),
            'CSV',
        ],
        ['a renamed ID column', file('s.csv', 'index,label\n1,0\n2,1\n3,0\n4,1\n'), 'CSV'],
        ['a header without rows', file('s.csv', 'id,label\n'), 'CSV'],
        ['a .npy file for a CSV problem', file('s.npy', NPY_BYTES), 'CSV'],
        ['a .json file for a CSV problem', file('s.json', '{"1": 0}'), 'CSV'],
        ['a repeated column', file('s.csv', 'id,label,label\n1,0,0\n2,1,1\n3,0,0\n4,1,1\n'), 'CSV'],
        ['a CSV for a ZIP problem', file('s.csv', VALID), 'ZIP'],
        ['a CSV for an NPY problem', file('s.csv', VALID), 'NPY'],
        ['broken JSON', file('s.json', '{"a": [1, 2}'), 'JSON'],
        // Known gaps: the value domain is not part of the format.
        [
            'probabilities instead of labels',
            file('s.csv', 'id,label\n1,0.2\n2,0.9\n3,0.1\n4,0.7\n'),
            'CSV',
        ],
        ['labels written as words', file('s.csv', 'id,label\n1,da\n2,nu\n3,da\n4,nu\n'), 'CSV'],
    ];

    it('catches at least 90% of a set of malformed uploads', async () => {
        const missed: string[] = [];
        for (const [name, upload, type] of MALFORMED) {
            const issues = await precheckSubmission(upload, type, type === 'CSV' ? FORMAT : null);
            if (issues.length === 0) missed.push(name);
        }

        expect(missed).toEqual(['probabilities instead of labels', 'labels written as words']);
        expect(1 - missed.length / MALFORMED.length).toBeGreaterThanOrEqual(0.9);
    });

    it('still checks the structure when the backend gives no format', async () => {
        await expect(
            precheckSubmission(file('s.csv', 'id,label\n1,0\n1,1\n'), 'CSV', null),
        ).resolves.toEqual([{ code: 'duplicateIds', id: '1' }]);
    });

    // ONIA problems put every task in one file: the same id repeats once per task, exactly as
    // often as in the ground truth ("GLOBAL" rows, or a museum id that is also a task number).
    it('accepts ids that repeat once per task, as in the ground truth', async () => {
        const format: SubmissionFormat = {
            idColumn: 'id',
            rowCount: 4,
            ids: ['GLOBAL', 'GLOBAL', 'a', 'b'],
        };
        const content = 'id,subtaskID,answer\nGLOBAL,1,5\nGLOBAL,2,3\na,3,0\nb,3,1\n';
        await expect(
            precheckSubmission(file('submission.csv', content), 'CSV', format),
        ).resolves.toEqual([]);
    });

    it('still counts every id after a repeated one', async () => {
        // The first repeated id used to stop the count, so every later id looked missing.
        const format: SubmissionFormat = {
            idColumn: 'id',
            rowCount: 5,
            ids: ['1', '2', '1', '3', '4'],
        };
        const content = 'id,subtaskID,answer\n1,1,9\n2,2,8\n1,6,0\n3,6,0\n';
        await expect(
            precheckSubmission(file('submission.csv', content), 'CSV', format),
        ).resolves.toEqual([
            { code: 'missingIds', count: 1, examples: '4' },
            { code: 'rowCount', expected: 5, actual: 4 },
        ]);
    });

    it('flags an id that repeats more often than in the ground truth', async () => {
        const format: SubmissionFormat = { idColumn: 'id', rowCount: 3, ids: ['GLOBAL', 'a', 'b'] };
        const content = 'id,subtaskID,answer\nGLOBAL,1,5\nGLOBAL,1,6\na,2,0\nb,2,1\n';
        await expect(
            precheckSubmission(file('submission.csv', content), 'CSV', format),
        ).resolves.toEqual(expect.arrayContaining([{ code: 'duplicateIds', id: 'GLOBAL' }]));
    });

    it('without a format, lets an id repeat once per task', async () => {
        await expect(
            precheckSubmission(file('s.csv', 'id,subtaskID,answer\n1,1,5\n1,6,0\n'), 'CSV', null),
        ).resolves.toEqual([]);
        await expect(
            precheckSubmission(file('s.csv', 'id,subtaskID,answer\n1,6,5\n1,6,0\n'), 'CSV', null),
        ).resolves.toEqual([{ code: 'duplicateIds', id: '1' }]);
    });

    it('does not count repeats in a task id column when the ids are not listed', async () => {
        // Above 20,000 rows the backend names the id column but leaves the ids out.
        const format = { idColumn: 'subtaskID', rowCount: 3, ids: null };
        await expect(
            precheckSubmission(
                file('s.csv', 'subtaskID,datapointID,answer\n1,1,5\n2,1,a\n2,2,b\n'),
                'CSV',
                format,
            ),
        ).resolves.toEqual([]);
    });
});
