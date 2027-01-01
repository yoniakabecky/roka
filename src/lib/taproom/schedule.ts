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
};

/** Changes to one day. `from` and `to` count only when the mode is 'custom'. */
export type DayEntry = { mode: DayMode; from: string; to: string; events: TaproomEvent[] };

/** `week` has seven days and starts on Sunday. `days` uses 'YYYY-MM-DD' keys. */
export type Schedule = { week: UsualDay[]; days: Record<string, DayEntry> };

export type OpenHours = { open: boolean; from: string; to: string };

export type DayInfo = OpenHours & {
	key: string;
	/** Open at other times than this weekday has in the usual week. */
	differentHours: boolean;
	events: TaproomEvent[];
};

export type ListedEvent = { day: number; title: string; sub: string };

export type CloseRangeResult =
	| { ok: true; count: number; days: Schedule['days'] }
	| { ok: false; reason: 'invalid' | 'reversed' | 'too-long' };

export const MAX_CLOSE_DAYS = 92;

const MS_PER_DAY = 86_400_000;

const pad = (n: number): string => String(n).padStart(2, '0');

const monthPrefix = (year: number, month: number): string => `${year}-${pad(month + 1)}-`;

export const toDateKey = (year: number, month: number, day: number): string =>
	monthPrefix(year, month) + pad(day);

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
		key,
		open: mode === 'custom' || (mode === 'usual' && usual.open),
		differentHours: mode === 'custom' && !sameAsUsual,
		from: hours.from,
		to: hours.to,
		events: (own?.events ?? []).filter((e) => e.title.trim())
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

export const hoursText = ({ open, from, to }: OpenHours, clock: Clock): string => {
	if (!open) return 'Closed';
	if (!from || !to) return 'Open';
	// Closing at midnight reads as 18–24, because 18–0 looks like a mistake.
	if (clock === '24' && to === '00:00') return `${clockText(from, clock)}–24`;
	return spanText(from, to, clock);
};

export const eventTimeText = (
	{ time, end }: Pick<TaproomEvent, 'time' | 'end'>,
	clock: Clock
): string => {
	if (!time) return '';
	if (clock === '24') return end ? `${time}–${end}` : time;
	return end ? spanText(time, end, clock) : clockText(time, clock);
};

export const listEvents = (
	schedule: Schedule,
	year: number,
	month: number,
	clock: Clock
): ListedEvent[] =>
	Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1).flatMap((day) =>
		getDayInfo(schedule, year, month, day)
			.events.toSorted((a, b) => a.time.localeCompare(b.time))
			.map((e) => ({
				day,
				title: e.title,
				sub: [eventTimeText(e, clock), e.info.trim()].filter(Boolean).join(', ')
			}))
	);

/* Changes to many days */

const parseDateKey = (key: string): Date | null => {
	const [year, month, day] = key.split('-').map(Number);
	const date = new Date(year, month - 1, day);
	// `Date` turns February 30 into March 2, so check that the date is still the same.
	return toDateKey(date.getFullYear(), date.getMonth(), date.getDate()) === key ? date : null;
};

/** Closes each day from `from` to `to` ('YYYY-MM-DD'). Events on those days stay. */
export const closeRange = (
	{ week, days }: Schedule,
	from: string,
	to: string
): CloseRangeResult => {
	const first = parseDateKey(from);
	const last = parseDateKey(to);
	if (!first || !last) return { ok: false, reason: 'invalid' };

	// Round, because a day with a clock change is not 24 hours long.
	const count = Math.round((last.getTime() - first.getTime()) / MS_PER_DAY) + 1;
	if (count < 1) return { ok: false, reason: 'reversed' };
	if (count > MAX_CLOSE_DAYS) return { ok: false, reason: 'too-long' };

	const next = { ...days };
	for (let i = 0; i < count; i++) {
		const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
		const key = toDateKey(date.getFullYear(), date.getMonth(), date.getDate());
		const usual = week[date.getDay()];
		const entry = days[key] ?? { from: usual.from, to: usual.to, events: [] };
		next[key] = { ...entry, mode: 'closed' };
	}
	return { ok: true, count, days: next };
};

/** Removes all day changes and events in one month. */
export const clearMonth = (days: Schedule['days'], year: number, month: number): Schedule['days'] =>
	Object.fromEntries(
		Object.entries(days).filter(([key]) => !key.startsWith(monthPrefix(year, month)))
	);
