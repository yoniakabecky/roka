import { flushSync } from 'svelte';
import { toast } from 'svelte-sonner';
import { downloadBlob } from '#lib/download.js';
import { drawPoster } from '#lib/taproom/draw-poster.js';
import { readLogo } from '#lib/taproom/logo.js';
import { loadPosterAssets } from '#lib/taproom/poster-assets.js';
import {
	clearMonth as clearMonthDays,
	closeRange,
	createDayEntry,
	daysInMonth,
	earlierEvents,
	parseDateKey,
	shiftMonth,
	toDateKey,
	withMode,
	type CloseRangeResult,
	type DayEntry,
	type DayMode,
	type TaproomEvent
} from '#lib/taproom/schedule.js';
import {
	loadTaproom,
	onOtherTabSave,
	saveLogo,
	saveTaproom,
	type SavedPart,
	type TaproomData
} from '#lib/taproom/storage.js';

const toPng = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
	new Promise((done) => canvas.toBlob(done, 'image/png'));

const createTaproom = () => {
	const data = $state<TaproomData>(loadTaproom());
	let selectedDay = $state<number | null>(null);
	let saving = $state(false);

	const selectedKey = $derived(
		selectedDay === null ? null : toDateKey(data.year, data.month, selectedDay)
	);
	const entry = $derived<DayEntry | undefined>(selectedKey ? data.days[selectedKey] : undefined);
	const earlier = $derived(selectedKey ? earlierEvents(data.days, selectedKey) : []);
	const mode = $derived<DayMode>(entry?.mode ?? 'usual');

	/** What is only in this tab, because the browser could not save it. */
	const unsaved: Record<SavedPart, boolean> = { logo: false, data: false };

	const trySave = (part: SavedPart, save: () => void) => {
		try {
			save();
			unsaved[part] = false;
		} catch {
			unsaved[part] = true;
			toast.error(
				'This browser cannot save your changes. Save the picture before you close the page.',
				{ id: 'taproom-storage' }
			);
		}
	};

	/** True while this tab takes the data of another tab. That data is already saved. */
	let receiving = false;

	// Every change goes to localStorage. The state lives as long as the app, so no cleanup.
	$effect.root(() => {
		$effect(() => {
			const current = $state.snapshot(data);
			if (!receiving) trySave('data', () => saveTaproom(current));
		});
		$effect(() => {
			const { logo } = data;
			if (!receiving) trySave('logo', () => saveLogo(logo));
		});
	});

	// Without this, the next change in this tab would write old data over the work of the other tab.
	onOtherTabSave((part) => {
		if (unsaved[part]) return;
		const saved = loadTaproom();
		const { logo, year, month } = data;
		receiving = true;
		if (part === 'logo') data.logo = saved.logo;
		// Each tab stays on its own month.
		else Object.assign(data, saved, { logo, year, month });
		flushSync();
		receiving = false;
	});

	const showMonth = (year: number, month: number) => {
		data.year = year;
		data.month = month;
		selectedDay = null;
	};

	const moveMonth = (by: number) => {
		const next = shiftMonth(data.year, data.month, by);
		showMonth(next.year, next.month);
	};

	const selectDay = (day: number) => {
		// The picture can still show the month before.
		if (day <= daysInMonth(data.year, data.month)) selectedDay = day;
	};

	/** Shows the month of this day ('YYYY-MM-DD') and picks the day. */
	const selectDate = (key: string) => {
		const date = parseDateKey(key);
		if (!date) return;
		showMonth(date.getFullYear(), date.getMonth());
		selectedDay = date.getDate();
	};

	/** The stored entry of the picked day. Makes one when the day has no changes yet. */
	const ensureEntry = (): DayEntry | null => {
		if (!selectedKey) return null;
		data.days[selectedKey] ??= createDayEntry();
		return data.days[selectedKey];
	};

	const setMode = (next: DayMode) => {
		const own = ensureEntry();
		if (!own || selectedDay === null) return;
		const usual = data.week[new Date(data.year, data.month, selectedDay).getDay()];
		Object.assign(own, withMode(own, next, usual));
	};

	const addEvent = () => {
		ensureEntry()?.events.push({ title: '', short: '', time: '', end: '', info: '' });
	};

	const removeEvent = (event: TaproomEvent) => {
		if (entry) entry.events = entry.events.filter((e) => e !== event);
	};

	const closeDays = (from: string, to: string): CloseRangeResult => {
		const result = closeRange($state.snapshot(data.days), from, to);
		if (result.ok) {
			data.days = result.days;
			const [year, month] = from.split('-').map(Number);
			showMonth(year, month - 1);
		}
		return result;
	};

	const clearMonth = () => {
		data.days = clearMonthDays($state.snapshot(data.days), data.year, data.month);
	};

	const setLogo = async (file: File) => {
		try {
			data.logo = await readLogo(file);
		} catch {
			toast.error('This logo does not work. Pick an SVG or PNG file of 500 KB or less.');
		}
	};

	const savePicture = async () => {
		saving = true;
		try {
			const poster = $state.snapshot(data);
			const logo = await loadPosterAssets(poster);
			const canvas = document.createElement('canvas');
			drawPoster(canvas.getContext('2d')!, poster, logo);
			const blob = await toPng(canvas);
			if (!blob) throw new Error('The canvas gave no picture');
			const month = toDateKey(poster.year, poster.month, 1).slice(0, 7);
			const filename = `taproom-hours-${month}-${poster.format}.png`;
			downloadBlob(blob, filename);
			toast.success(`Saved ${filename}`);
		} catch {
			toast.error('The picture was not saved. Please try again.');
		} finally {
			saving = false;
		}
	};

	return {
		/** Change its fields directly. Each change is saved. */
		data,
		get selectedDay() {
			return selectedDay;
		},
		/** Changes to the picked day, if it has any. */
		get entry() {
			return entry;
		},
		get selectedKey() {
			return selectedKey;
		},
		/** Events on the picked day that started on an earlier day. */
		get earlierEvents() {
			return earlier;
		},
		get mode() {
			return mode;
		},
		get saving() {
			return saving;
		},
		moveMonth,
		selectDay,
		selectDate,
		setMode,
		addEvent,
		removeEvent,
		closeDays,
		clearMonth,
		setLogo,
		savePicture
	};
};

const taproom = createTaproom();
export const useTaproom = () => taproom;
