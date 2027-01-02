import { describe, it, expect } from 'vitest';
import {
	clearMonth,
	closeRange,
	createUsualWeek,
	daysInMonth,
	earlierEvents,
	eventTimeText,
	getDayInfo,
	hoursText,
	listEvents,
	monthGrid,
	shiftMonth,
	toDateKey,
	timeChoices,
	type DayEntry,
	type Schedule
} from './schedule';
import { day, event } from './test-data';

// January 2026 starts on a Thursday. Months are 0-based, as in Date.
const JAN = 0;

const schedule = (days: Schedule['days'] = {}): Schedule => ({ week: createUsualWeek(), days });

describe('toDateKey', () => {
	it('pads the month and the day', () => {
		expect(toDateKey(2026, JAN, 5)).toBe('2026-01-05');
	});
});

describe('getDayInfo', () => {
	it('uses the usual week when the day has no changes', () => {
		// Saturday
		expect(getDayInfo(schedule(), 2026, JAN, 3)).toEqual({
			open: true,
			differentHours: false,
			from: '12:00',
			to: '23:00',
			events: []
		});
	});

	it('is closed on a day the usual week closes', () => {
		// Monday
		const info = getDayInfo(schedule(), 2026, JAN, 5);
		expect(info.open).toBe(false);
	});

	it('opens a usually closed day that has different hours', () => {
		const days = { '2026-01-05': day({ mode: 'custom', from: '10:00', to: '14:00' }) };
		expect(getDayInfo(schedule(days), 2026, JAN, 5)).toMatchObject({
			open: true,
			from: '10:00',
			to: '14:00'
		});
	});

	it('knows when the hours are not the usual hours', () => {
		const different = (d: number, entry: DayEntry) =>
			getDayInfo(schedule({ [toDateKey(2026, JAN, d)]: entry }), 2026, JAN, d).differentHours;
		// Saturday, usually 12:00 to 23:00
		expect(different(3, day({ mode: 'custom', from: '12:00', to: '20:00' }))).toBe(true);
		expect(different(3, day({ mode: 'custom', from: '12:00', to: '23:00' }))).toBe(false);
		expect(different(3, day({ mode: 'closed' }))).toBe(false);
		// Monday, usually closed but with the same stored times
		expect(different(5, day({ mode: 'custom', from: '15:00', to: '22:00' }))).toBe(true);
	});

	it('follows the usual week, not the stored times, in usual mode', () => {
		const days = { '2026-01-03': day({ from: '01:00', to: '02:00' }) };
		expect(getDayInfo(schedule(days), 2026, JAN, 3)).toMatchObject({ from: '12:00', to: '23:00' });
	});

	it('keeps the event on a day closed by hand', () => {
		const days = { '2026-01-03': day({ mode: 'closed', events: [event()] }) };
		expect(getDayInfo(schedule(days), 2026, JAN, 3)).toMatchObject({
			open: false,
			events: [event()]
		});
	});

	it('leaves out events without a name', () => {
		const days = { '2026-01-03': day({ events: [event({ title: '  ' }), event()] }) };
		expect(getDayInfo(schedule(days), 2026, JAN, 3).events).toEqual([event()]);
	});
});

describe('hoursText', () => {
	const open = (from: string, to: string) => ({ open: true, from, to });

	it.each([
		['15:00', '22:00', '15–22', '3–10pm'],
		['11:30', '22:00', '11:30–22', '11:30am–10pm'],
		['12:00', '23:00', '12–23', '12–11pm'],
		['18:00', '02:00', '18–2', '6pm–2am'],
		['18:00', '00:00', '18–24', '6pm–12am'],
		['00:00', '06:00', '0–6', '12–6am']
	])('writes %s to %s as %s and %s', (from, to, text24, text12) => {
		expect(hoursText(open(from, to), '24')).toBe(text24);
		expect(hoursText(open(from, to), '12')).toBe(text12);
	});

	it('says Closed when the day is not open', () => {
		expect(hoursText({ open: false, from: '15:00', to: '22:00' }, '24')).toBe('Closed');
	});

	it('says Open when a time is missing', () => {
		expect(hoursText(open('15:00', ''), '24')).toBe('Open');
	});
});

describe('eventTimeText', () => {
	it.each([
		['19:00', '21:00', '19:00–21:00', '7–9pm'],
		['11:00', '13:30', '11:00–13:30', '11am–1:30pm'],
		['19:00', '', '19:00', '7pm'],
		['', '', '', '']
	])('writes start "%s" and end "%s"', (time, end, text24, text12) => {
		expect(eventTimeText({ time, end }, '24')).toBe(text24);
		expect(eventTimeText({ time, end }, '12')).toBe(text12);
	});
});

describe('listEvents', () => {
	it('lists events by day and then by start time', () => {
		const days = {
			'2026-01-20': day({
				events: [event({ title: 'Late' }), event({ title: 'Early', time: '12:00' })]
			}),
			'2026-01-02': day({ events: [event({ title: 'First' })] })
		};
		expect(listEvents(schedule(days), 2026, JAN, '24').map((e) => [e.day, e.title])).toEqual([
			[2, 'First'],
			[20, 'Early'],
			[20, 'Late']
		]);
	});

	it('joins the time and the details', () => {
		const days = { '2026-01-02': day({ events: [event({ end: '21:00', info: ' Free entry ' })] }) };
		expect(listEvents(schedule(days), 2026, JAN, '12')[0].sub).toBe('7–9pm, Free entry');
	});

	it('has an event on a closed day, and no closed days without events', () => {
		const days = {
			'2026-01-02': day({ mode: 'closed' }),
			'2026-01-03': day({ mode: 'closed', events: [event()] })
		};
		expect(listEvents(schedule(days), 2026, JAN, '24').map((e) => e.day)).toEqual([3]);
	});

	it('leaves out events in other months', () => {
		const days = { '2026-02-01': day({ events: [event()] }) };
		expect(listEvents(schedule(days), 2026, JAN, '24')).toEqual([]);
	});
});

describe('event of more than one day', () => {
	const festival = event({ title: 'Festival', lastDay: '2026-02-02' });
	const days = { '2026-01-30': day({ events: [festival] }) };
	const titles = (month: number, d: number) =>
		getDayInfo(schedule(days), 2026, month, d).events.map((e) => e.title);

	it('is on each day from its first to its last day, also in the next month', () => {
		expect(titles(JAN, 29)).toEqual([]);
		for (const d of [30, 31]) expect(titles(JAN, d)).toEqual(['Festival']);
		for (const d of [1, 2]) expect(titles(1, d)).toEqual(['Festival']);
		expect(titles(1, 3)).toEqual([]);
	});

	it('does not change the hours of the other days', () => {
		const closed = { '2026-01-30': day({ mode: 'closed', events: [festival] }) };
		expect(getDayInfo(schedule(closed), 2026, JAN, 31).open).toBe(true);
	});

	it('is one line in the list of each month, with the days in that month', () => {
		const list = (month: number) =>
			listEvents(schedule(days), 2026, month, '24').map((e) => [e.day, e.lastDay, e.title]);
		expect(list(JAN)).toEqual([[30, 31, 'Festival']]);
		expect(list(1)).toEqual([[1, 2, 'Festival']]);
		expect(list(2)).toEqual([]);
	});

	it('is an event of one day when the last day is before the first day', () => {
		const wrong = { '2026-01-30': day({ events: [event({ lastDay: '2026-01-02' })] }) };
		expect(listEvents(schedule(wrong), 2026, JAN, '24')).toMatchObject([{ day: 30, lastDay: 30 }]);
		expect(getDayInfo(schedule(wrong), 2026, JAN, 30).events).toHaveLength(1);
	});

	it('tells which events of a day started before it', () => {
		const withOwn = { ...days, '2026-01-31': day({ events: [event()] }) };
		expect(earlierEvents(withOwn, '2026-01-31')).toEqual([
			{ start: '2026-01-30', title: 'Festival' }
		]);
		expect(earlierEvents(withOwn, '2026-01-30')).toEqual([]);
	});
});

describe('closeRange', () => {
	const closedKeys = (days: Schedule['days']) =>
		Object.keys(days)
			.filter((key) => days[key].mode === 'closed')
			.sort();

	it('closes a range across two months', () => {
		const result = closeRange({}, '2026-01-30', '2026-02-02');
		if (!result.ok) throw new Error(result.reason);
		expect(result.count).toBe(4);
		expect(closedKeys(result.days)).toEqual([
			'2026-01-30',
			'2026-01-31',
			'2026-02-01',
			'2026-02-02'
		]);
	});

	it('keeps the events and the different hours on the closed days', () => {
		const before = day({ mode: 'custom', from: '10:00', to: '14:00', events: [event()] });
		const result = closeRange({ '2026-01-03': before }, '2026-01-03', '2026-01-03');
		if (!result.ok) throw new Error(result.reason);
		expect(result.days['2026-01-03']).toEqual({ ...before, mode: 'closed' });
	});

	it('keeps changes outside the range', () => {
		const other = day({ events: [event()] });
		const result = closeRange({ '2026-01-10': other }, '2026-01-03', '2026-01-04');
		if (!result.ok) throw new Error(result.reason);
		expect(result.days['2026-01-10']).toEqual(other);
	});

	it('does not change the schedule it gets', () => {
		const input = { '2026-01-03': day() };
		closeRange(input, '2026-01-03', '2026-01-04');
		expect(input).toEqual({ '2026-01-03': day() });
	});

	it('takes 92 days and refuses 93', () => {
		expect(closeRange({}, '2026-01-01', '2026-04-02')).toMatchObject({
			ok: true,
			count: 92
		});
		expect(closeRange({}, '2026-01-01', '2026-04-03')).toEqual({
			ok: false,
			reason: 'too-long'
		});
	});

	it('refuses a last day before the first day', () => {
		expect(closeRange({}, '2026-01-02', '2026-01-01')).toEqual({
			ok: false,
			reason: 'reversed'
		});
	});

	it.each(['', '2026-02-30', 'soon'])('refuses "%s" as a date', (bad) => {
		expect(closeRange({}, bad, '2026-03-01')).toEqual({ ok: false, reason: 'invalid' });
	});
});

describe('clearMonth', () => {
	it('removes the changes in that month only', () => {
		const days = { '2026-01-03': day(), '2026-01-31': day(), '2026-02-01': day() };
		expect(clearMonth(days, 2026, JAN)).toEqual({ '2026-02-01': day() });
	});

	describe('with an event from January 30 to March 2', () => {
		const long = event({ title: 'Festival', lastDay: '2026-03-02' });
		const days = { '2026-01-30': day({ events: [long] }) };
		const shownIn = (left: Schedule['days']) =>
			[0, 1, 2].map((month) =>
				listEvents(schedule(left), 2026, month, '24').map((e) => [e.day, e.lastDay])
			);

		it('keeps the part after the month', () => {
			expect(shownIn(clearMonth(days, 2026, JAN))).toEqual([[], [[1, 28]], [[1, 2]]]);
		});

		it('keeps the part before the month', () => {
			expect(shownIn(clearMonth(days, 2026, 2))).toEqual([[[30, 31]], [[1, 28]], []]);
		});

		it('keeps both parts when the month is in the middle', () => {
			expect(shownIn(clearMonth(days, 2026, 1))).toEqual([[[30, 31]], [], [[1, 2]]]);
		});
	});

	it('keeps what the next month already has on the day that gets the rest of an event', () => {
		const long = event({ title: 'Festival', lastDay: '2026-02-01' });
		const own = day({ mode: 'closed', events: [event({ title: 'Own' })] });
		const left = clearMonth(
			{ '2026-01-31': day({ events: [long] }), '2026-02-01': own },
			2026,
			JAN
		);
		expect(Object.keys(left)).toEqual(['2026-02-01']);
		expect(left['2026-02-01'].mode).toBe('closed');
		expect(left['2026-02-01'].events.map((e) => e.title)).toEqual(['Festival', 'Own']);
	});
});

describe('month math', () => {
	it('knows the length of February', () => {
		expect(daysInMonth(2026, 1)).toBe(28);
		expect(daysInMonth(2028, 1)).toBe(29);
	});

	it('moves over the end and the start of a year', () => {
		expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
		expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
	});

	it('needs six rows for August 2026 from Monday', () => {
		expect(monthGrid(2026, 7, 1)).toEqual({ lead: 5, days: 31, rows: 6 });
	});

	it('has other empty places when the week starts on Sunday', () => {
		expect(monthGrid(2026, 1, 0)).toEqual({ lead: 0, days: 28, rows: 4 });
		expect(monthGrid(2026, 1, 1)).toEqual({ lead: 6, days: 28, rows: 5 });
	});
});

describe('timeChoices', () => {
	it('has every quarter of an hour of the day', () => {
		const times = timeChoices('');
		expect(times).toHaveLength(96);
		expect(times.slice(0, 3)).toEqual(['00:00', '00:15', '00:30']);
		expect(times.at(-1)).toBe('23:45');
	});

	it('keeps a saved time that is between two quarters', () => {
		const times = timeChoices('19:10');
		expect(times).toHaveLength(97);
		expect(times.slice(76, 79)).toEqual(['19:00', '19:10', '19:15']);
		expect(timeChoices('19:15')).toHaveLength(96);
	});
});
