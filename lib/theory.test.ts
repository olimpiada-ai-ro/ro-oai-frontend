import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }));

import {
    answeredCount,
    clockOffset,
    correctCount,
    formatCountdown,
    groupTopicsBySection,
    keepPunctuationWithFormulas,
    localizeQuestion,
    resumeIndex,
    secondsLeft,
    topicAccuracy,
    type TheoryQuestion,
    type TheoryTopicStat,
} from '@/lib/theory';

function question(overrides: Partial<TheoryQuestion> = {}): TheoryQuestion {
    return {
        id: 1,
        topic: 'KNN',
        section: 'CLASSICAL_ML',
        difficulty: 'EASY',
        points: 1,
        prompt: '<p>Enunț</p>',
        promptEn: null,
        options: [
            { text: '<p>Unu</p>', textEn: null },
            { text: '<p>Doi</p>', textEn: '<p>Two</p>' },
        ],
        chosenOption: null,
        correct: null,
        correctOption: null,
        explanation: null,
        explanationEn: null,
        ...overrides,
    };
}

describe('theory questions (T-17)', () => {
    it('keeps Romanian texts for Romanian readers', () => {
        const texts = localizeQuestion(question({ promptEn: '<p>Prompt</p>' }), 'ro');
        expect(texts.prompt).toBe('<p>Enunț</p>');
        expect(texts.options).toEqual(['<p>Unu</p>', '<p>Doi</p>']);
    });

    it('uses English where it exists and Romanian where it does not', () => {
        const texts = localizeQuestion(
            question({ promptEn: '<p>Prompt</p>', explanation: '<p>De ce</p>' }),
            'en',
        );
        expect(texts.prompt).toBe('<p>Prompt</p>');
        expect(texts.options).toEqual(['<p>Unu</p>', '<p>Two</p>']);
        expect(texts.explanation).toBe('<p>De ce</p>');
    });

    it('continues a session at its first unanswered question', () => {
        const questions = [
            question({ id: 1, chosenOption: 0, correct: true }),
            question({ id: 2, chosenOption: 1, correct: false }),
            question({ id: 3 }),
        ];
        expect(resumeIndex({ questions })).toBe(2);
        expect(answeredCount({ questions })).toBe(2);
        expect(correctCount({ questions })).toBe(1);
        expect(resumeIndex({ questions: questions.slice(0, 2) })).toBe(0);
    });
});

describe('the simulation clock (T-17)', () => {
    it('counts down on the server clock, not the device clock', () => {
        const deviceNow = Date.parse('2026-12-04T10:00:00Z');
        // The device is five minutes behind the server.
        const offset = clockOffset('2026-12-04T10:05:00Z', deviceNow);
        expect(offset).toBe(300_000);
        expect(secondsLeft('2026-12-04T10:45:00Z', deviceNow, offset)).toBe(2400);
    });

    it('never goes below zero and copes with missing times', () => {
        const now = Date.parse('2026-12-04T11:00:00Z');
        expect(secondsLeft('2026-12-04T10:45:00Z', now, 0)).toBe(0);
        expect(secondsLeft(null, now, 0)).toBe(0);
        expect(secondsLeft('never', now, 0)).toBe(0);
        expect(clockOffset('never', now)).toBe(0);
    });

    it('rounds a started second up, so the clock shows 0:00 only at the end', () => {
        const now = Date.parse('2026-12-04T10:44:59.400Z');
        expect(secondsLeft('2026-12-04T10:45:00Z', now, 0)).toBe(1);
    });

    it('formats minutes and seconds, and hours only when there are any', () => {
        expect(formatCountdown(2700)).toBe('45:00');
        expect(formatCountdown(247)).toBe('4:07');
        expect(formatCountdown(0)).toBe('0:00');
        expect(formatCountdown(3725)).toBe('1:02:05');
        expect(formatCountdown(-5)).toBe('0:00');
    });
});

describe('topic statistics (T-17)', () => {
    const stat = (
        topic: TheoryTopicStat['topic'],
        section: TheoryTopicStat['section'],
        answered: number,
        correct: number,
    ): TheoryTopicStat => ({ topic, section, questions: 2, answered, correct });

    it('has no accuracy before the first answer', () => {
        expect(topicAccuracy({ answered: 0, correct: 0 })).toBeNull();
        expect(topicAccuracy({ answered: 3, correct: 2 })).toBe(67);
    });

    it('groups topics by syllabus section, in the syllabus order', () => {
        const groups = groupTopicsBySection([
            stat('VALUE_FUNCTIONS', 'REINFORCEMENT_LEARNING', 1, 1),
            stat('KNN', 'CLASSICAL_ML', 2, 1),
            stat('PCA', 'CLASSICAL_ML', 0, 0),
        ]);
        expect(groups.map((group) => group.section)).toEqual([
            'CLASSICAL_ML',
            'REINFORCEMENT_LEARNING',
        ]);
        expect(groups[0]).toMatchObject({ questions: 4, answered: 2, correct: 1 });
        expect(groups[0].topics.map((topic) => topic.topic)).toEqual(['KNN', 'PCA']);
    });
});

describe('formulas next to punctuation (T-17)', () => {
    const glued = (text: string) => `<span class="whitespace-nowrap">${text}</span>`;

    it('keeps the punctuation after a short formula on its line', () => {
        expect(keepPunctuationWithFormulas('<p>Punctele $(1, 4)$, $(2, 5)$ și $(3, 6)$.</p>')).toBe(
            `<p>Punctele ${glued('$(1, 4)$,')} $(2, 5)$ și ${glued('$(3, 6)$.')}</p>`,
        );
    });

    it('keeps the brackets around a formula with it', () => {
        expect(keepPunctuationWithFormulas('eroarea ($k = 3$) scade')).toBe(
            `eroarea ${glued('($k = 3$)')} scade`,
        );
    });

    it('leaves alone formulas without punctuation, long formulas and prices', () => {
        const long = '$w_1 x_1 + w_2 x_2 + w_3 x_3 + b = 0{,}5$, deci';
        expect(keepPunctuationWithFormulas('cu $k = 1$ decide')).toBe('cu $k = 1$ decide');
        expect(keepPunctuationWithFormulas(long)).toBe(long);
        expect(keepPunctuationWithFormulas('costă $5, apoi $10')).toBe('costă $5, apoi $10');
    });

    it('leaves formulas in tags and comments as they are', () => {
        // In an attribute, the span's quotes used to end the value, and the image became an element.
        const note = 'data-note="<img src=x onerror=alert(1)>"';
        const html = `<p title="($x$)," ${note}>Vezi ($y$), apoi</p><!-- ($z$), -->`;

        const result = keepPunctuationWithFormulas(html);

        expect(result).toBe(
            `<p title="($x$)," ${note}>Vezi ${glued('($y$),')} apoi</p><!-- ($z$), -->`,
        );
        document.body.innerHTML = result;
        expect(document.querySelector('img')).toBeNull();
    });
});
