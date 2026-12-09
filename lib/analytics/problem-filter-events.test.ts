import { describe, expect, it } from 'vitest';

import { describeProblemFilterChange, type FilterSnapshot } from './problem-filter-events';

const none: FilterSnapshot = {
    search: '',
    difficulty: [],
    categoryIds: [],
    competitionIds: [],
    sources: [],
    tags: [],
    status: null,
    sort: null,
};

const names = (previous: FilterSnapshot, next: FilterSnapshot) =>
    describeProblemFilterChange(previous, next).map(
        ({ name, properties }) =>
            `${name}:${properties?.filterType ?? properties?.searchType}:${
                properties?.filterValue ?? properties?.searchTerm
            }:${properties?.filterAction ?? ''}`,
    );

describe('describeProblemFilterChange', () => {
    it('says nothing when nothing changed', () => {
        expect(describeProblemFilterChange(none, none)).toEqual([]);
        const some = { ...none, difficulty: ['EASY'], search: 'regresie' };
        expect(describeProblemFilterChange(some, { ...some })).toEqual([]);
    });

    it('reports a filter turned on and a filter turned off', () => {
        expect(names(none, { ...none, difficulty: ['EASY'] })).toEqual([
            'filter_apply:difficulty:EASY:add',
        ]);
        expect(
            names({ ...none, difficulty: ['EASY', 'HARD'] }, { ...none, difficulty: ['HARD'] }),
        ).toEqual(['filter_apply:difficulty:EASY:remove']);
    });

    it('names each kind of filter, and writes ids as texts', () => {
        expect(
            names(none, {
                ...none,
                categoryIds: [4],
                competitionIds: [37],
                sources: ['ONIA'],
                tags: ['computer-vision'],
            }),
        ).toEqual([
            'filter_apply:category:4:add',
            'filter_apply:competition:37:add',
            'filter_apply:source:ONIA:add',
            'filter_apply:skill_tag:computer-vision:add',
        ]);
    });

    it('reports the status and the order when they change', () => {
        expect(names(none, { ...none, status: 'SOLVED' })).toEqual([
            'filter_apply:status:SOLVED:set',
        ]);
        expect(
            names({ ...none, status: 'SOLVED', tags: ['nlp'] }, { ...none, tags: ['nlp'] }),
        ).toEqual(['filter_apply:status:all:remove']);
        expect(
            names({ ...none, tags: ['nlp'] }, { ...none, tags: ['nlp'], sort: 'newest' }),
        ).toEqual(['filter_apply:sort:newest:set']);
    });

    it('reports clearing everything as one event', () => {
        expect(
            names(
                { ...none, search: 'cnn', difficulty: ['EASY', 'HARD'], categoryIds: [1, 2] },
                none,
            ),
        ).toEqual(['filter_apply:all:all:clear']);
    });

    it('reports a new search once, trimmed, and not an emptied one', () => {
        expect(names(none, { ...none, search: '  regresie liniară ' })).toEqual([
            'search:problems:regresie liniară:',
        ]);
        expect(names({ ...none, search: 'regresie' }, { ...none, search: 'regresie ' })).toEqual(
            [],
        );
        expect(
            names(
                { ...none, search: 'regresie', tags: ['nlp'] },
                { ...none, search: '', tags: ['nlp'] },
            ),
        ).toEqual([]);
    });
});
