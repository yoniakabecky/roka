// Months are 0-based here, as in `Date`. Times are 'HH:MM', or '' when not set.

export type Clock = '24' | '12';
/** 0 is Sunday and 1 is Monday, as in `Date.getDay()`. */
export type WeekStart = 0 | 1;
export type DayMode = 'usual' | 'custom' | 'closed';

export type UsualDay = { open: boolean; from: string; to: string };

export type TaproomEvent = {
	title: string;
	/** Name for the glass. 'EVENT' is used when this is empty. */
	short: string;
	time: string;
	end: string;
	info: string;
	/** 'YYYY-MM-DD', for an event of more than one day. It is stored on its first day only. */
	lastDay?: string;
};

/**
 * Changes to one day. `from` and `to` count only when the mode is 'custom'.
 * They are '' until the day gets different hours, so that they never hold old usual hours.
 */
export type DayEntry = { mode: DayMode; from: string; to: string; events: TaproomEvent[] };

/** `week` has seven days and starts on Sunday. `days` uses 'YYYY-MM-DD' keys. */
export type Schedule = { week: UsualDay[]; days: Record<string, DayEntry> };

export type DayInfo = UsualDay & {
	/** Open at other times than this weekday has in the usual week. */
	differentHours: boolean;
	events: TaproomEvent[];
};

/** `day` and `lastDay` are the days in the shown month. They are the same for one day. */
export type ListedEvent = { day: number; lastDay: number; title: string; sub: string };

export type CloseRangeResult =
	| { ok: true; count: number; days: Schedule['days'] }
	| { ok: false; reason: 'invalid' | 'reversed' | 'too-long' };

export const MAX_CLOSE_DAYS = 92;

const MS_PER_DAY = 86_400_000;

const pad = (n: number): string => String(n).padStart(2, '0');

const monthPrefix = (year: number, month: number): string => `${year}-${pad(month + 1)}-`;

export const toDateKey = (year: number, month: number, day: number): string =>
	monthPrefix(year, month) + pad(day);

const keyOf = (date: Date): string =>
	toDateKey(date.getFullYear(), date.getMonth(), date.getDate());

export const createUsualWeek = (): UsualDay[] => [
	{ open: true, from: '12:00', to: '20:00' },
	{ open: false, from: '15:00', to: '22:00' },
	{ open: false, from: '15:00', to: '22:00' },
	{ open: true, from: '15:00', to: '22:00' },
	{ open: true, from: '15:00', to: '22:00' },
	{ open: true, from: '15:00', to: '23:00' },
	{ open: true, from: '12:00', to: '23:00' }
];

/** Times for the time picker, one every 15 minutes, and the saved time when it is not one of them. */
export const timeChoices = (current: string): string[] => {
	const times = Array.from(
		{ length: 96 },
		(_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`
	);
	return current && !times.includes(current) ? [...times, current].sort() : times;
};

/** The entry of a day that has no changes yet. */
export const createDayEntry = (): DayEntry => ({ mode: 'usual', from: '', to: '', events: [] });

/** Gives the entry another mode. Different hours start from the usual hours, until the user changes them. */
export const withMode = (entry: DayEntry, mode: DayMode, usual: UsualDay): DayEntry => {
	const changed = entry.mode === 'custom' && (entry.from !== usual.from || entry.to !== usual.to);
	const own = entry.mode === 'custom' && !changed ? { from: '', to: '' } : entry;
	const { from, to } = mode === 'custom' && !own.from && !own.to ? usual : own;
	return { ...entry, mode, from, to };
};

/* Month math */

export const daysInMonth = (year: number, month: number): number =>
	new Date(year, month + 1, 0).getDate();

export const shiftMonth = (
	year: number,
	month: number,
	by: number
): { year: number; month: number } => {
	const date = new Date(year, month + by, 1);
	return { year: date.getFullYear(), month: date.getMonth() };
};

/** `lead` is the number of empty places before day 1. */
export const monthGrid = (
	year: number,
	month: number,
	weekStart: WeekStart
): { lead: number; days: number; rows: number } => {
	const lead = (new Date(year, month, 1).getDay() - weekStart + 7) % 7;
	const days = daysInMonth(year, month);
	return { lead, days, rows: Math.ceil((lead + days) / 7) };
};

/* Day lookup */

/** Events with a name that are on at least one day from `from` to `to`, with their own days. */
const eventsBetween = (days: Schedule['days'], from: string, to: string) =>
	Object.entries(days).flatMap(([start, { events }]) =>
		events
			.map((event) => ({
				event,
				start,
				last: event.lastDay && event.lastDay > start ? event.lastDay : start
			}))
			.filter(({ event, last }) => event.title.trim() && start <= to && last >= from)
	);

/** Events with a name that are on at least one day of the month. */
export const monthEvents = ({ days }: Schedule, year: number, month: number) =>
	eventsBetween(
		days,
		toDateKey(year, month, 1),
		toDateKey(year, month, daysInMonth(year, month))
	).map(({ event }) => event);

/** Events on this day that started on an earlier day. */
export const earlierEvents = (
	days: Schedule['days'],
	key: string
): { start: string; title: string }[] =>
	eventsBetween(days, key, key)
		.filter(({ start }) => start < key)
		.map(({ start, event }) => ({ start, title: event.title }));

export const getDayInfo = (
	{ week, days }: Schedule,
	year: number,
	month: number,
	day: number
): DayInfo => {
	const key = toDateKey(year, month, day);
	const own = days[key];
	const usual = week[new Date(year, month, day).getDay()];
	const mode = own?.mode ?? 'usual';
	const hours = mode === 'custom' ? own : usual;
	const sameAsUsual = usual.open && hours.from === usual.from && hours.to === usual.to;
	return {
		open: mode === 'custom' || (mode === 'usual' && usual.open),
		differentHours: mode === 'custom' && !sameAsUsual,
		from: hours.from,
		to: hours.to,
		events: eventsBetween(days, key, key).map(({ event }) => event)
	};
};

/* Text in the picture. It stays in English in both app languages. */

const clockText = (time: string, clock: Clock, suffix = true): string => {
	const [hours, minutes] = time.split(':').map(Number);
	const tail = minutes ? `:${pad(minutes)}` : '';
	if (clock === '24') return `${hours}${tail}`;
	return `${hours % 12 || 12}${tail}${suffix ? (hours < 12 ? 'am' : 'pm') : ''}`;
};

const spanText = (from: string, to: string, clock: Clock): string => {
	const sameHalf = from < '12:00' === to < '12:00';
	return `${clockText(from, clock, !sameHalf)}–${clockText(to, clock)}`;
};

/** The hours in numbers, or '' when a time is not set. */
export const hoursSpan = ({ from, to }: UsualDay, clock: Clock): string => {
	if (!from || !to) return '';
	// Closing at midnight reads as 18–24, because 18–0 looks like a mistake.
	if (clock === '24' && to === '00:00') return `${clockText(from, clock)}–24`;
	return spanText(from, to, clock);
};

export const hoursText = (hours: UsualDay, clock: Clock): string =>
	hours.open ? hoursSpan(hours, clock) || 'Open' : 'Closed';

export const eventTimeText = (
	{ time, end }: Pick<TaproomEvent, 'time' | 'end'>,
	clock: Clock
): string => {
	if (!time) return '';
	if (clock === '24') return end ? `${time}–${end}` : time;
	return end ? spanText(time, end, clock) : clockText(time, clock);
};

export const listEvents = (
	{ days }: Schedule,
	year: number,
	month: number,
	clock: Clock
): ListedEvent[] => {
	const first = toDateKey(year, month, 1);
	const end = toDateKey(year, month, daysInMonth(year, month));
	const dayOf = (key: string) => Number(key.slice(-2));
	return eventsBetween(days, first, end)
		.map(({ event, start, last }) => ({
			event,
			day: dayOf(start < first ? first : start),
			lastDay: dayOf(last > end ? end : last)
		}))
		.sort((a, b) => a.day - b.day || a.event.time.localeCompare(b.event.time))
		.map(({ event, day, lastDay }) => ({
			day,
			lastDay,
			title: event.title,
			sub: [eventTimeText(event, clock), event.info.trim()].filter(Boolean).join(', ')
		}));
};

/* Changes to many days */

export const parseDateKey = (key: string): Date | null => {
	const [year, month, day] = key.split('-').map(Number);
	const date = new Date(year, month - 1, day);
	// `Date` turns February 30 into March 2, so check that the date is still the same.
	return keyOf(date) === key ? date : null;
};

/** Closes each day from `from` to `to` ('YYYY-MM-DD'). Events on those days stay. */
export const closeRange = (days: Schedule['days'], from: string, to: string): CloseRangeResult => {
	const first = parseDateKey(from);
	const last = parseDateKey(to);
	if (!first || !last) return { ok: false, reason: 'invalid' };

	// Round, because a day with a clock change is not 24 hours long.
	const count = Math.round((last.getTime() - first.getTime()) / MS_PER_DAY) + 1;
	if (count < 1) return { ok: false, reason: 'reversed' };
	if (count > MAX_CLOSE_DAYS) return { ok: false, reason: 'too-long' };

	const next = { ...days };
	for (let i = 0; i < count; i++) {
		const key = keyOf(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
		next[key] = { ...(days[key] ?? createDayEntry()), mode: 'closed' };
	}
	return { ok: true, count, days: next };
};

/**
 * Removes all day changes and events in one month. An event that is also in another month keeps
 * its days there. The part after the month moves to the first day of the next month.
 */
export const clearMonth = (
	days: Schedule['days'],
	year: number,
	month: number
): Schedule['days'] => {
	const first = toDateKey(year, month, 1);
	const end = toDateKey(year, month, daysInMonth(year, month));
	const dayBefore = keyOf(new Date(year, month, 0));
	const dayAfter = keyOf(new Date(year, month + 1, 1));
	const next: Schedule['days'] = {};
	const rest: TaproomEvent[] = [];
	for (const [key, entry] of Object.entries(days)) {
		if (key <= end) rest.push(...entry.events.filter(({ lastDay }) => lastDay && lastDay > end));
		if (key > end) next[key] = entry;
		if (key < first) {
			const events = entry.events.map((event) =>
				event.lastDay && event.lastDay >= first ? { ...event, lastDay: dayBefore } : event
			);
			next[key] = { ...entry, events };
		}
	}
	if (rest.length) {
		const own = next[dayAfter] ?? createDayEntry();
		next[dayAfter] = { ...own, events: [...rest, ...own.events] };
	}
	return next;
};
