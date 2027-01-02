import {
	createUsualWeek,
	parseDateKey,
	type Clock,
	type DayEntry,
	type Schedule,
	type TaproomEvent,
	type UsualDay,
	type WeekStart
} from './schedule';

const STORAGE_KEY = 'roka_taproom';
/** The logo can be large, so it has its own place. Other changes then do not write it again. */
const LOGO_KEY = 'roka_taproom_logo';

const FORMATS = ['post', 'story'] as const;
const THEME_NAMES = ['bottle', 'stout', 'sky', 'gold'] as const;

export type PosterFormat = (typeof FORMATS)[number];
export type ThemeName = (typeof THEME_NAMES)[number];

export type TaproomData = Schedule & {
	year: number;
	/** 0-based, as in `Date` */
	month: number;
	format: PosterFormat;
	/** Picture as a data URL, or '' for no logo. It stays in this browser. */
	logo: string;
	theme: ThemeName;
	clock: Clock;
	weekStart: WeekStart;
};

const createDefaults = (): TaproomData => {
	const now = new Date();
	return {
		year: now.getFullYear(),
		month: now.getMonth(),
		format: 'post',
		logo: '',
		theme: 'bottle',
		clock: '24',
		weekStart: 1,
		week: createUsualWeek(),
		days: {}
	};
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

const isString = (v: unknown): v is string => typeof v === 'string';

/** Also false for a picture file when the browser does not know its type. */
export const isLogo = (v: unknown): v is string => isString(v) && /^(data:image\/.*)?$/.test(v);

const isTime = (v: unknown): v is string => isString(v) && /^(([01]\d|2[0-3]):[0-5]\d)?$/.test(v);

const isOneOf =
	<T>(...options: T[]) =>
	(v: unknown): v is T =>
		options.includes(v as T);

const isUsualDay = (v: unknown): v is UsualDay =>
	isRecord(v) && typeof v.open === 'boolean' && isTime(v.from) && isTime(v.to);

const isWeek = (v: unknown): v is UsualDay[] =>
	Array.isArray(v) && v.length === 7 && v.every(isUsualDay);

const isEvent = (v: unknown): v is TaproomEvent =>
	isRecord(v) &&
	isString(v.title) &&
	isString(v.short) &&
	isTime(v.time) &&
	isTime(v.end) &&
	isString(v.info);

/** Drops a broken last day, so that the event itself stays. */
const readEvent = ({ lastDay, ...event }: TaproomEvent): TaproomEvent =>
	isString(lastDay) && parseDateKey(lastDay) ? { ...event, lastDay } : event;

const isDayMode = isOneOf<DayEntry['mode']>('usual', 'custom', 'closed');

const readDay = (v: unknown): DayEntry | null => {
	if (!isRecord(v) || !isDayMode(v.mode) || !isTime(v.from) || !isTime(v.to)) return null;
	if (!Array.isArray(v.events)) return null;
	return { mode: v.mode, from: v.from, to: v.to, events: v.events.filter(isEvent).map(readEvent) };
};

const readDays = (v: unknown): Schedule['days'] => {
	const days: Schedule['days'] = {};
	if (!isRecord(v)) return days;
	for (const [key, value] of Object.entries(v)) {
		const day = readDay(value);
		if (day) days[key] = day;
	}
	return days;
};

const pick = <T>(v: unknown, isValid: (v: unknown) => v is T, fallback: T): T =>
	isValid(v) ? v : fallback;

const isYear = (v: unknown): v is number => Number.isInteger(v);
const isMonth = (v: unknown): v is number => isYear(v) && v >= 0 && v <= 11;

/** Broken or missing fields get their default, so one bad field does not lose the rest. */
export const loadTaproom = (): TaproomData => {
	const defaults = createDefaults();
	try {
		// Before the rest, so that the logo stays when the other data is broken.
		defaults.logo = pick(localStorage.getItem(LOGO_KEY), isLogo, '');
		const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
		if (!isRecord(stored)) return defaults;
		return {
			year: pick(stored.year, isYear, defaults.year),
			month: pick(stored.month, isMonth, defaults.month),
			format: pick(stored.format, isOneOf(...FORMATS), defaults.format),
			logo: defaults.logo,
			theme: pick(stored.theme, isOneOf(...THEME_NAMES), defaults.theme),
			clock: pick(stored.clock, isOneOf<Clock>('24', '12'), defaults.clock),
			weekStart: pick(stored.weekStart, isOneOf<WeekStart>(0, 1), defaults.weekStart),
			week: pick(stored.week, isWeek, defaults.week),
			days: readDays(stored.days)
		};
	} catch {
		return defaults;
	}
};

/** Saves all but the logo. `saveLogo` does that. */
export const saveTaproom = (data: TaproomData): void => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, logo: undefined }));
};

export const saveLogo = (logo: string): void => {
	localStorage.setItem(LOGO_KEY, logo);
};

/** The logo and all the other data are saved apart from each other. */
export type SavedPart = 'logo' | 'data';

/** Calls `onSave` when the page saves a part in another tab of this browser. */
export const onOtherTabSave = (onSave: (part: SavedPart) => void): void => {
	window.addEventListener('storage', ({ key }) => {
		// The key is null when the other tab clears everything.
		if (key === null || key === STORAGE_KEY) onSave('data');
		if (key === null || key === LOGO_KEY) onSave('logo');
	});
};
