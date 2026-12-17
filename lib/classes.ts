import { fetchApi } from '@/lib/api';
import { getLocaleString } from '@/lib/i18n-formatting';
import type { IdentityPresentation } from '@/lib/identity-presentation';
import type { Locale } from '@/lib/types';

/** Teacher classes (task T-16). Mirrors `ClassroomDtos`. */

export type ClassRole = 'TEACHER' | 'STUDENT';

export type ClassSummary = {
    id: number;
    name: string;
    description: string | null;
    role: ClassRole;
    teacherName: string;
    teacherIdentityPresentation?: IdentityPresentation | null;
    memberCount: number;
    /** Assignments whose due date has not passed. */
    openAssignments: number;
    createdAt: string;
};

export type MyClasses = {
    /** Whether an administrator approved this account as a teacher. */
    canCreate: boolean;
    teaching: ClassSummary[];
    learning: ClassSummary[];
};

export type ClassAssignment = {
    id: number;
    problemSetId: number;
    slug: string;
    title: string;
    titleEn: string | null;
    dueAt: string;
    note: string | null;
    problemCount: number;
    createdAt: string;
    /** For a student: their own numbers. Null for the teacher. */
    solved: number | null;
    solvedOnTime: number | null;
};

export type ClassAssignmentProgress = {
    assignmentId: number;
    solved: number;
    solvedOnTime: number;
    attempted: number;
};

export type ClassPathProgress = {
    started: boolean;
    currentWeek: number | null;
    totalWeeks: number;
    stepsDone: number;
    stepsTotal: number;
    currentModule: string | null;
    currentModuleEn: string | null;
};

/** One student on the teacher's dashboard; only public problems count. */
export type ClassStudent = {
    userId: string;
    username: string;
    identityPresentation?: IdentityPresentation | null;
    firstName: string | null;
    lastName: string | null;
    joinedAt: string;
    lastActivityAt: string | null;
    submissionsLast7Days: number;
    submissionsLast30Days: number;
    problemsSolved: number;
    problemsAttempted: number;
    seasonScore: number;
    path: ClassPathProgress;
    assignments: ClassAssignmentProgress[];
};

export type ClassLeaderboardRow = {
    rank: number;
    userId: string;
    username: string;
    identityPresentation?: IdentityPresentation | null;
    score: number;
    solved: number;
    you: boolean;
};

export type ClassDetail = {
    summary: ClassSummary;
    /** For the teacher only. */
    joinLinkActive: boolean | null;
    assignments: ClassAssignment[];
    /** For the teacher only. */
    students: ClassStudent[] | null;
    leaderboard: ClassLeaderboardRow[];
    season: string;
};

export type ClassJoinPreview = {
    classId: number;
    name: string;
    description: string | null;
    teacherName: string;
    teacherIdentityPresentation?: IdentityPresentation | null;
    memberCount: number;
    alreadyMember: boolean;
    ownClass: boolean;
    full: boolean;
};

/** An HTTP failure of the classes API, with its status. */
export class ClassesError extends Error {
    constructor(public readonly status: number) {
        super(`Classes request failed with status ${status}`);
    }
}

const JOIN_TOKEN_KEY = 'class-join-token';
const JOIN_TOKEN_PREFIX = 'class_';

function url(path: string): string {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL}/classes${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetchApi(url(path), {
        ...init,
        headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    });
    if (!res.ok) throw new ClassesError(res.status);
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const fetchMyClasses = () => request<MyClasses>('');

export const createClass = (input: { name: string; description: string }) =>
    request<ClassSummary>('', { method: 'POST', body: JSON.stringify(input) });

export const fetchClass = (id: number) => request<ClassDetail>(`/${id}`);

export const updateClass = (id: number, input: { name: string; description: string }) =>
    request<ClassSummary>(`/${id}`, { method: 'PUT', body: JSON.stringify(input) });

export const deleteClass = (id: number) => request<void>(`/${id}`, { method: 'DELETE' });

/** Opens a new join link, replacing the old one. The link is shown only this once. */
export const generateJoinLink = (id: number) =>
    request<{ url: string }>(`/${id}/join-link`, { method: 'POST' });

export const revokeJoinLink = (id: number) =>
    request<void>(`/${id}/join-link`, { method: 'DELETE' });

export const previewJoin = (token: string) =>
    request<ClassJoinPreview>('/join/preview', { method: 'POST', body: JSON.stringify({ token }) });

export const joinClass = (token: string) =>
    request<ClassSummary>('/join', { method: 'POST', body: JSON.stringify({ token }) });

export const leaveClass = (id: number) => request<void>(`/${id}/membership`, { method: 'DELETE' });

export const removeClassMember = (id: number, userId: string) =>
    request<void>(`/${id}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' });

export const addClassAssignment = (
    id: number,
    input: { problemSetId: number; dueAt: string; note: string },
) =>
    request<ClassAssignment>(`/${id}/assignments`, {
        method: 'POST',
        body: JSON.stringify(input),
    });

export const deleteClassAssignment = (id: number, assignmentId: number) =>
    request<void>(`/${id}/assignments/${assignmentId}`, { method: 'DELETE' });

/** The teacher's dashboard as a CSV file, fetched with the session and saved by the browser. */
export async function downloadClassCsv(id: number): Promise<void> {
    const res = await fetchApi(url(`/${id}/export.csv`));
    if (!res.ok) throw new ClassesError(res.status);
    const href = URL.createObjectURL(await res.blob());
    const link = document.createElement('a');
    link.href = href;
    link.download = `clasa-${id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(href);
}

/**
 * The token of a join link. It travels in the address's fragment, which browsers never
 * send to a server, and is kept for this tab while the student signs in.
 */
export function readJoinToken(
    hash: string,
    storage: Pick<Storage, 'getItem'> | null,
): string | null {
    const fromHash = new URLSearchParams(hash.replace(/^#/, '')).get('token');
    const token = fromHash ?? storage?.getItem(JOIN_TOKEN_KEY) ?? null;
    return token && token.startsWith(JOIN_TOKEN_PREFIX) && token.length <= 200 ? token : null;
}

export function rememberJoinToken(token: string, storage: Pick<Storage, 'setItem'>): void {
    storage.setItem(JOIN_TOKEN_KEY, token);
}

export function forgetJoinToken(storage: Pick<Storage, 'removeItem'>): void {
    storage.removeItem(JOIN_TOKEN_KEY);
}

/** A student's display name for their teacher: the real name when they gave one. */
export function studentName(
    student: Pick<ClassStudent, 'firstName' | 'lastName' | 'username'>,
): string {
    const name = [student.lastName, student.firstName].filter(Boolean).join(' ').trim();
    return name || student.username;
}

const ROMANIA = 'Europe/Bucharest';

/** How far Romanian time is ahead of UTC at an instant, in minutes. */
function romanianOffsetMinutes(at: Date): number {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: ROMANIA,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    }).formatToParts(at);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((entry) => entry.type === type)?.value ?? 0);
    const wallClock = Date.UTC(
        part('year'),
        part('month') - 1,
        part('day'),
        part('hour'),
        part('minute'),
        part('second'),
    );
    return Math.round((wallClock - at.getTime()) / 60_000);
}

/**
 * The instant a homework day ends: 23:59 in Romania on a `YYYY-MM-DD` day, whatever the
 * teacher's own time zone. Null for anything that is not a real day.
 */
export function romanianDayEnd(day: string): string | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match) return null;
    const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const wallClock = Date.UTC(year, month - 1, date, 23, 59, 0);
    const check = new Date(wallClock);
    if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) return null;
    // Romania changes its clocks at 01:00 UTC, so the offset two or three hours earlier
    // is the same as at this instant.
    return new Date(wallClock - romanianOffsetMinutes(check) * 60_000).toISOString();
}

/** A day in Romania as `YYYY-MM-DD`, some days from now. */
export function romanianDay(now: Date, daysAhead = 0): string {
    const shifted = new Date(now.getTime() + daysAhead * 86_400_000);
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: ROMANIA,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(shifted);
}

/** Each language in its own format; English keeps its British day-month order here. */
function formatOf(locale: string): string {
    return locale === 'en' ? 'en-GB' : getLocaleString(locale as Locale);
}

/** A date and time in Romania, the same on the server and in the browser. */
export function formatRomanianDateTime(value: string, locale: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(formatOf(locale), {
        timeZone: ROMANIA,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

export function formatRomanianDate(value: string, locale: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(formatOf(locale), {
        timeZone: ROMANIA,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

/** How many students finished an assignment, and how many of them in time. */
export function assignmentCompletion(
    assignment: Pick<ClassAssignment, 'id' | 'problemCount'>,
    students: Pick<ClassStudent, 'assignments'>[],
): { finished: number; onTime: number; started: number } {
    let finished = 0;
    let onTime = 0;
    let started = 0;
    for (const student of students) {
        const progress = student.assignments.find((entry) => entry.assignmentId === assignment.id);
        if (!progress) continue;
        if (progress.attempted > 0 || progress.solved > 0) started += 1;
        if (assignment.problemCount > 0 && progress.solved >= assignment.problemCount) {
            finished += 1;
            if (progress.solvedOnTime >= assignment.problemCount) onTime += 1;
        }
    }
    return { finished, onTime, started };
}

/** Season points, with at most two decimals. */
export function formatPoints(value: number, locale: string): string {
    return new Intl.NumberFormat(formatOf(locale), { maximumFractionDigits: 2 }).format(value);
}
