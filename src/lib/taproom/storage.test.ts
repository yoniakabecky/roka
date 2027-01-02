import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createUsualWeek } from './schedule';
import { loadTaproom, saveLogo, saveTaproom, type TaproomData } from './storage';

const KEY = 'roka_taproom';
const LOGO_KEY = 'roka_taproom_logo';

const DEFAULTS: TaproomData = {
	year: 2026,
	month: 0,
	format: 'post',
	logo: '',
	theme: 'bottle',
	clock: '24',
	weekStart: 1,
	week: createUsualWeek(),
	days: {}
};

const SAVED: TaproomData = {
	year: 2027,
	month: 11,
	format: 'story',
	logo: 'data:image/png;base64,AAAA',
	theme: 'sky',
	clock: '12',
	weekStart: 0,
	week: createUsualWeek().map((d) => ({ ...d, open: true })),
	days: {
		'2027-12-24': {
			mode: 'closed',
			from: '15:00',
			to: '22:00',
			events: [{ title: 'Party', short: '', time: '19:00', end: '', info: '' }]
		}
	}
};

const createStorage = () => {
	const store = new Map<string, string>();
	return {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value)
	};
};

const store = (value: unknown) => localStorage.setItem(KEY, JSON.stringify(value));

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 0, 15));
	vi.stubGlobal('localStorage', createStorage());
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('loadTaproom', () => {
	it('starts with this month, the usual week and no events', () => {
		expect(loadTaproom()).toEqual(DEFAULTS);
	});

	it('returns what was saved', () => {
		saveTaproom(SAVED);
		saveLogo(SAVED.logo);
		expect(loadTaproom()).toEqual(SAVED);
	});

	it('keeps the logo out of the other data, so that a change does not write it again', () => {
		saveTaproom(SAVED);
		expect(localStorage.getItem(KEY)).not.toContain(SAVED.logo);
	});

	it('keeps the logo when the other data is broken', () => {
		saveLogo(SAVED.logo);
		localStorage.setItem(KEY, '{not json');
		expect(loadTaproom()).toEqual({ ...DEFAULTS, logo: SAVED.logo });
	});

	it('has no logo when the stored one is not a picture', () => {
		store(SAVED);
		localStorage.setItem(LOGO_KEY, 'https://example.com/logo.svg');
		expect(loadTaproom()).toEqual({ ...SAVED, logo: '' });
	});

	it.each(['bottle', 'stout', 'sky', 'gold'])('keeps the %s colors', (theme) => {
		store({ ...SAVED, theme });
		expect(loadTaproom().theme).toBe(theme);
	});

	it('fills missing fields', () => {
		store({ theme: 'sky' });
		expect(loadTaproom()).toEqual({ ...DEFAULTS, theme: 'sky' });
	});

	it('returns the defaults when the JSON is broken', () => {
		localStorage.setItem(KEY, '{not json');
		expect(loadTaproom()).toEqual(DEFAULTS);
	});

	it.each([null, 7, 'text', []])('returns the defaults when the stored value is %j', (value) => {
		store(value);
		expect(loadTaproom()).toEqual(DEFAULTS);
	});

	it.each([
		['year', '2026'],
		['month', 12],
		['format', 'reel'],
		['theme', 'pink'],
		['clock', 24],
		['weekStart', 3],
		['week', []],
		['week', [null, null, null, null, null, null, null]],
		['days', 'none']
	])('uses the default when only %s is broken (%j)', (field, value) => {
		saveLogo(SAVED.logo);
		store({ ...SAVED, [field]: value });
		expect(loadTaproom()).toEqual({ ...SAVED, [field]: DEFAULTS[field as keyof TaproomData] });
	});

	it('drops broken days and broken events but keeps the good ones', () => {
		const good = SAVED.days['2027-12-24'];
		store({
			...SAVED,
			days: {
				'2027-12-24': { ...good, events: [null, { title: 5 }, ...good.events] },
				'2027-12-25': null,
				'2027-12-26': { ...good, mode: 'maybe' },
				'2027-12-27': { ...good, events: 'none' }
			}
		});
		expect(loadTaproom().days).toEqual({ '2027-12-24': good });
	});

	it('keeps the last day of an event, and drops only the last day when it is broken', () => {
		const saved = SAVED.days['2027-12-24'];
		const [party] = saved.events;
		const load = (lastDay: unknown) => {
			store({ ...SAVED, days: { '2027-12-24': { ...saved, events: [{ ...party, lastDay }] } } });
			return loadTaproom().days['2027-12-24'].events;
		};
		expect(load('2027-12-25')).toEqual([{ ...party, lastDay: '2027-12-25' }]);
		for (const broken of ['2027-02-31', 'x', 5]) expect(load(broken)).toEqual([party]);
	});

	it('returns new objects each time so callers cannot change the defaults', () => {
		const first = loadTaproom();
		first.week[0].open = false;
		first.days['2026-01-01'] = SAVED.days['2027-12-24'];
		expect(loadTaproom()).toEqual(DEFAULTS);
	});
});
