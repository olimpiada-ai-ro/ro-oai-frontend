import { fetchApi } from '@/lib/api';
import { tokenizeHtml } from '@/lib/html-tokens';

/**
 * The theory trainer (task T-17). Mirrors `TheoryDtos`: questions on the subtopics the
 * IOAI syllabus asks for in theory, in a daily quiz, a review of mistakes and timed
 * simulations.
 */

export const THEORY_SECTIONS = [
    'CLASSICAL_ML',
    'NEURAL_NETWORKS',
    'COMPUTER_VISION',
    'NLP_AUDIO',
    'REINFORCEMENT_LEARNING',
] as const;

export type TheorySection = (typeof THEORY_SECTIONS)[number];

export type TheoryTopic =
    | 'LINEAR_REGRESSION'
    | 'LOGISTIC_REGRESSION'
    | 'REGULARIZATION'
    | 'KNN'
    | 'DECISION_TREES'
    | 'SVM'
    | 'KMEANS'
    | 'PCA'
    | 'EVALUATION_METRICS'
    | 'UNDERFITTING_OVERFITTING'
    | 'CONFUSION_MATRIX_ROC'
    | 'PERCEPTRON'
    | 'GRADIENT_DESCENT'
    | 'BACKPROPAGATION'
    | 'ACTIVATION_FUNCTIONS'
    | 'LOSS_FUNCTIONS'
    | 'MLP'
    | 'EMBEDDINGS'
    | 'POOLING'
    | 'ATTENTION'
    | 'TRANSFORMERS'
    | 'SGD_MINIBATCH'
    | 'CONVOLUTIONAL_LAYERS'
    | 'PRETRAINED_TEXT_ENCODERS'
    | 'LANGUAGE_MODELING'
    | 'AGENT_ENVIRONMENT_LOOP'
    | 'POLICIES_RETURNS_DISCOUNT'
    | 'VALUE_FUNCTIONS';

export type TheorySessionKind = 'DAILY' | 'REVIEW' | 'SIMULATION';

export type TheoryDaily = {
    /** Today in Romanian time, as YYYY-MM-DD. */
    date: string;
    state: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
    answered: number;
    total: number;
    correct: number;
    sessionId: number | null;
};

export type TheoryStreak = { current: number; longest: number; doneToday: boolean };

export type TheorySessionSummary = {
    id: number;
    kind: TheorySessionKind;
    startedAt: string;
    endsAt: string | null;
    finishedAt: string | null;
    score: number | null;
    maxScore: number;
    answered: number;
    total: number;
};

export type TheorySimulationInfo = {
    available: boolean;
    questions: number;
    minutes: number;
    running: TheorySessionSummary | null;
    recent: TheorySessionSummary[];
};

export type TheoryTopicStat = {
    topic: TheoryTopic;
    section: TheorySection;
    questions: number;
    answered: number;
    correct: number;
};

export type TheoryOverview = {
    /** Whether enough questions are published for a daily quiz. */
    available: boolean;
    publishedQuestions: number;
    daily: TheoryDaily;
    streak: TheoryStreak;
    /** Questions whose latest answer was wrong. */
    mistakes: number;
    simulation: TheorySimulationInfo;
    topics: TheoryTopicStat[];
};

/** Texts are HTML rendered by the backend from Markdown; formulas are still `$...$`. */
export type TheoryQuestion = {
    id: number;
    topic: TheoryTopic;
    section: TheorySection;
    difficulty: 'EASY' | 'MEDIUM' | 'HARD';
    points: number;
    prompt: string;
    promptEn: string | null;
    options: { text: string; textEn: string | null }[];
    chosenOption: number | null;
    /** Null until the answer may be shown. */
    correct: boolean | null;
    correctOption: number | null;
    explanation: string | null;
    explanationEn: string | null;
};

export type TheorySession = {
    id: number;
    kind: TheorySessionKind;
    quizDate: string | null;
    startedAt: string;
    /** Simulations only. */
    endsAt: string | null;
    finishedAt: string | null;
    finished: boolean;
    score: number | null;
    maxScore: number;
    serverTime: string;
    questions: TheoryQuestion[];
};

/** An HTTP failure of the theory API, with its status. */
export class TheoryError extends Error {
    constructor(public readonly status: number) {
        super(`Theory request failed with status ${status}`);
    }
}

function url(path: string): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}/theory${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetchApi(url(path), {
        ...init,
        headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    });
    if (!res.ok) throw new TheoryError(res.status);
    return (await res.json()) as T;
}

export const fetchTheoryOverview = () => request<TheoryOverview>('');

/** Today's quiz: started now, or as the student left it. */
export const startDailyQuiz = () => request<TheorySession>('/daily', { method: 'POST' });

/** Up to five of the student's mistakes; an open review is resumed. */
export const startMistakesReview = () => request<TheorySession>('/review', { method: 'POST' });

/** A timed paper; one that is still running is resumed. */
export const startTheorySimulation = () =>
    request<TheorySession>('/simulations', { method: 'POST' });

export const fetchTheorySession = (id: number) => request<TheorySession>(`/sessions/${id}`);

export const answerTheoryQuestion = (sessionId: number, questionId: number, option: number) =>
    request<TheorySession>(`/sessions/${sessionId}/answers`, {
        method: 'POST',
        body: JSON.stringify({ questionId, option }),
    });

/** Hands in a simulation before its time is up. */
export const finishTheorySession = (sessionId: number) =>
    request<TheorySession>(`/sessions/${sessionId}/finish`, { method: 'POST' });

/** A question's texts in the reader's language; English falls back to Romanian. */
export function localizeQuestion(
    question: TheoryQuestion,
    locale: string,
): { prompt: string; options: string[]; explanation: string | null } {
    const english = locale === 'en';
    return {
        prompt: (english && question.promptEn) || question.prompt,
        options: question.options.map((option) => (english && option.textEn) || option.text),
        explanation: (english && question.explanationEn) || question.explanation,
    };
}

/**
 * Where a session continues: its first unanswered question, or the first one when all
 * are answered.
 */
export function resumeIndex(session: Pick<TheorySession, 'questions'>): number {
    const index = session.questions.findIndex((question) => question.chosenOption === null);
    return index === -1 ? 0 : index;
}

export function answeredCount(session: Pick<TheorySession, 'questions'>): number {
    return session.questions.filter((question) => question.chosenOption !== null).length;
}

export function correctCount(session: Pick<TheorySession, 'questions'>): number {
    return session.questions.filter((question) => question.correct === true).length;
}

/**
 * How far the server's clock is ahead of this device's, in milliseconds, so a countdown
 * does not depend on the student's clock.
 */
export function clockOffset(serverTime: string, deviceNow: number): number {
    const server = Date.parse(serverTime);
    return Number.isNaN(server) ? 0 : server - deviceNow;
}

/** Whole seconds left of a timed session; never negative. */
export function secondsLeft(endsAt: string | null, deviceNow: number, offset: number): number {
    if (!endsAt) return 0;
    const end = Date.parse(endsAt);
    if (Number.isNaN(end)) return 0;
    return Math.max(0, Math.ceil((end - (deviceNow + offset)) / 1000));
}

/** `45:00`, `4:07`; hours only when there are any. */
export function formatCountdown(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = String(seconds % 60).padStart(2, '0');
    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}`
        : `${minutes}:${rest}`;
}

/** The share of a topic's answered questions whose latest answer was right, in percent. */
export function topicAccuracy(stat: Pick<TheoryTopicStat, 'answered' | 'correct'>): number | null {
    return stat.answered === 0 ? null : Math.round((100 * stat.correct) / stat.answered);
}

export type TheorySectionGroup = {
    section: TheorySection;
    topics: TheoryTopicStat[];
    questions: number;
    answered: number;
    correct: number;
};

/** Topic statistics grouped by syllabus section, in the syllabus's order. */
export function groupTopicsBySection(topics: TheoryTopicStat[]): TheorySectionGroup[] {
    return THEORY_SECTIONS.map((section) => {
        const own = topics.filter((topic) => topic.section === section);
        return {
            section,
            topics: own,
            questions: own.reduce((sum, topic) => sum + topic.questions, 0),
            answered: own.reduce((sum, topic) => sum + topic.answered, 0),
            correct: own.reduce((sum, topic) => sum + topic.correct, 0),
        };
    }).filter((group) => group.topics.length > 0);
}

/** A short inline formula with the bracket before it and the punctuation after it. */
const FORMULA_WITH_PUNCTUATION = /(\()?(\$\S(?:[^$<>\n]{0,22}\S)?\$)(?!\d)([,.;:!?)]+)?/g;

/**
 * Keeps a short formula on one line with the punctuation next to it, so a line never
 * starts with the comma that followed a formula. Long formulas are left alone: they may
 * still need to break inside on a phone.
 */
export function keepPunctuationWithFormulas(html: string): string {
    if (!html.includes('$')) return html;

    // In text only: put in a tag, the span's quotes would end the attribute value it is in.
    return tokenizeHtml(html)
        .map((token) => {
            const source = html.slice(token.start, token.end);
            if (token.type !== 'text') return source;
            return source.replace(
                FORMULA_WITH_PUNCTUATION,
                (
                    match: string,
                    open: string | undefined,
                    _formula: string,
                    close: string | undefined,
                ) => (open || close ? `<span class="whitespace-nowrap">${match}</span>` : match),
            );
        })
        .join('');
}
