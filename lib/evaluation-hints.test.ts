import { describe, expect, it } from 'vitest';

import { explainEvaluationError } from '@/lib/evaluation-hints';

describe('evaluation hints', () => {
    it.each([
        ['CSV data is empty or invalid', null, { key: 'emptyFile' }],
        ['Failed to decode predictions data as UTF-8', null, { key: 'encoding' }],
        ['Predictions exceed the 100MB limit', null, { key: 'tooLarge' }],
        ['Invalid or corrupted ZIP file: bad header', null, { key: 'zip' }],
        [
            "Script execution failed: 'label'",
            "Traceback...\nKeyError: 'label'",
            { key: 'missingColumn', column: 'label' },
        ],
        ['Script execution failed', "KeyError: 'Unnamed: 0'", { key: 'indexColumn' }],
        [
            "Script execution failed: could not convert string to float: 'da'",
            null,
            { key: 'nonNumeric' },
        ],
        [
            'Found input variables with inconsistent numbers of samples: [400, 399]',
            null,
            { key: 'rowCount' },
        ],
        ['Input contains NaN.', null, { key: 'nan' }],
        [
            'Error tokenizing data. C error: Expected 2 fields in line 5, saw 3',
            null,
            { key: 'csvFormat' },
        ],
        ['Evaluation timed out after 30 seconds', null, { key: 'timeout' }],
    ])('explains %j', (message, stderr, hint) => {
        expect(explainEvaluationError(message, stderr)).toEqual(hint);
    });

    it('leaves unknown and empty messages alone', () => {
        expect(
            explainEvaluationError('Lipsesc 12 ID-uri din test.csv, de exemplu 1801.', ''),
        ).toBeNull();
        expect(explainEvaluationError(null, null)).toBeNull();
    });
});
