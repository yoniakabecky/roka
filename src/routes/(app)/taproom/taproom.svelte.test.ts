import { describe, it, expect, beforeEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { toast } from 'svelte-sonner';
import { loadLocale } from 'wuchale/load-utils';
import { downloadBlob } from '#lib/download.js';
import type { TaproomData } from '#lib/taproom/storage.js';

vi.mock('svelte-sonner', () => ({
	toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() }
}));
vi.mock('#lib/download.js', () => ({ downloadBlob: vi.fn() }));

const KEY = 'roka_taproom';

const stored = (): TaproomData => {
	flushSync();
	return JSON.parse(localStorage.getItem(KEY)!);
};

const storedLogo = () => {
	flushSync();
	return localStorage.getItem('roka_taproom_logo');
};

// taproom.svelte.ts exports one shared state. A unique query makes Vite load a new copy of the
// module, so each test gets its own state.
let fresh = 0;
const freshTaproom = async () => {
	// +layout.ts loads the catalog in the app; without it toasts show "[i18n-404:…]".
	await loadLocale('en');
	const mod: typeof import('./taproom.svelte') = await import(
		/* @vite-ignore */ `${new URL('./taproom.svelte.ts', import.meta.url).pathname}?fresh=${fresh++}`
	);
	const taproom = mod.useTaproom();
	taproom.data.year = 2026;
	taproom.data.month = 0;
	return taproom;
};

beforeEach(() => {
	localStorage.clear();
	vi.clearAllMocks();
	vi.restoreAllMocks();
});

describe('saving', () => {
	it('saves a change, and a new page load has it', async () => {
		const taproom = await freshTaproom();
		taproom.data.theme = 'sky';
		taproom.data.week[1].open = true;
		expect(stored()).toMatchObject({ theme: 'sky' });

		const reloaded = await freshTaproom();
		expect(reloaded.data.theme).toBe('sky');
		expect(reloaded.data.week[1].open).toBe(true);
	});

	it('tells the user when the browser cannot save', async () => {
		const taproom = await freshTaproom();
		flushSync();
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		taproom.data.theme = 'sky';
		flushSync();
		expect(toast.error).toHaveBeenCalledOnce();
	});
});

describe('another tab', () => {
	/** What the browser does in this tab when another tab saves. */
	const saveInOtherTab = (key: string, value: string) => {
		localStorage.setItem(key, value);
		window.dispatchEvent(new StorageEvent('storage', { key }));
	};

	it('shows what the other tab saved, and does not write over it', async () => {
		const taproom = await freshTaproom();
		const events = [{ title: 'Live', short: '', time: '', end: '', info: '' }];
		const days = { '2026-01-03': { mode: 'usual', from: '', to: '', events } };
		const other = JSON.stringify({ ...stored(), month: 5, theme: 'sky', days });
		taproom.selectDay(3);
		saveInOtherTab(KEY, other);
		expect(taproom.entry?.events[0].title).toBe('Live');
		expect(taproom.data.theme).toBe('sky');
		// This tab stays on its own month.
		expect([taproom.data.month, taproom.selectedDay]).toEqual([0, 3]);
		// Saving here would send the data back and forth between the tabs.
		flushSync();
		expect(localStorage.getItem(KEY)).toBe(other);

		taproom.moveMonth(1);
		expect(stored()).toMatchObject({ month: 1, theme: 'sky', days });
	});

	it('shows the logo of the other tab', async () => {
		const taproom = await freshTaproom();
		saveInOtherTab('roka_taproom_logo', 'data:image/png;base64,AAAA');
		expect(taproom.data.logo).toBe('data:image/png;base64,AAAA');
	});

	it.each([
		['logo', 'logo'],
		['data', 'theme']
	] as const)('keeps its own %s when it could not save it', async (part, field) => {
		const taproom = await freshTaproom();
		const value = { logo: 'data:image/png;base64,BBBB', theme: 'sky' } as const;
		const other = JSON.stringify({ ...stored(), theme: 'gold' });
		const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('full');
		});
		if (part === 'logo') taproom.data.logo = value.logo;
		else taproom.data.theme = value.theme;
		flushSync();
		full.mockRestore();
		saveInOtherTab(KEY, other);
		expect(taproom.data[field]).toBe(value[field]);
	});

	it('takes the events of the other tab when only the logo was not saved', async () => {
		const taproom = await freshTaproom();
		const setItem = Storage.prototype.setItem;
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
			if (key === 'roka_taproom_logo') throw new Error('full');
			setItem.call(this, key, value);
		});
		taproom.data.logo = 'data:image/png;base64,BBBB';
		const other = JSON.stringify({ ...stored(), theme: 'gold' });
		saveInOtherTab(KEY, other);
		expect(taproom.data).toMatchObject({ theme: 'gold', logo: 'data:image/png;base64,BBBB' });
	});
});

describe('month', () => {
	it('moves over the end of the year and lets go of the picked day', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(5);
		taproom.moveMonth(-1);
		expect([taproom.data.year, taproom.data.month]).toEqual([2025, 11]);
		expect(taproom.selectedDay).toBeNull();
	});

	it('clears this month only', async () => {
		const taproom = await freshTaproom();
		taproom.closeDays('2026-01-31', '2026-02-01');
		taproom.clearMonth();
		expect(Object.keys(stored().days)).toEqual(['2026-02-01']);
	});
});

describe('picked day', () => {
	it('starts different hours from the usual hours of that weekday', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3); // Saturday
		expect(taproom.mode).toBe('usual');
		taproom.setMode('custom');
		expect(taproom.mode).toBe('custom');
		expect(stored().days['2026-01-03']).toEqual({
			mode: 'custom',
			from: '12:00',
			to: '23:00',
			events: []
		});
	});

	it('starts different hours from the usual hours of now, not from old ones', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3); // Saturday
		taproom.addEvent();
		taproom.data.week[6].from = '17:00';
		taproom.setMode('custom');
		expect(taproom.entry).toMatchObject({ from: '17:00', to: '23:00' });

		// Not changed by the user, so they are still the usual hours.
		taproom.setMode('usual');
		taproom.data.week[6].from = '18:00';
		taproom.setMode('custom');
		expect(taproom.entry).toMatchObject({ from: '18:00', to: '23:00' });
	});

	it('keeps the different hours that the user picked', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3);
		taproom.setMode('custom');
		taproom.entry!.from = '10:00';
		taproom.setMode('closed');
		taproom.data.week[6].from = '17:00';
		taproom.setMode('custom');
		expect(taproom.entry).toMatchObject({ from: '10:00', to: '23:00' });
	});

	it('keeps the events when the taproom closes that day', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3);
		taproom.addEvent();
		taproom.entry!.events[0].title = 'Live music';
		taproom.setMode('closed');
		expect(stored().days['2026-01-03']).toMatchObject({
			mode: 'closed',
			events: [{ title: 'Live music' }]
		});
	});

	it('removes the event the user picks', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3);
		for (const title of ['A', 'B', 'C']) {
			taproom.addEvent();
			taproom.entry!.events.at(-1)!.title = title;
		}
		taproom.removeEvent(taproom.entry!.events[1]);
		expect(stored().days['2026-01-03'].events.map((e) => e.title)).toEqual(['A', 'C']);
	});

	it('does not pick a day that the month does not have', async () => {
		const taproom = await freshTaproom();
		taproom.moveMonth(1); // February
		taproom.selectDay(31);
		expect(taproom.selectedDay).toBeNull();
	});

	it('does not store a day that the user only looks at', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3);
		expect(stored().days).toEqual({});
	});
});

describe('closeDays', () => {
	it('closes the days and shows the month of the first day', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3);
		expect(taproom.closeDays('2026-03-30', '2026-04-01')).toMatchObject({ ok: true, count: 3 });
		expect(Object.keys(stored().days)).toEqual(['2026-03-30', '2026-03-31', '2026-04-01']);
		expect([taproom.data.year, taproom.data.month]).toEqual([2026, 2]);
		expect(taproom.selectedDay).toBeNull();
	});

	it('does not keep the usual hours of today for later', async () => {
		const taproom = await freshTaproom();
		taproom.selectDay(3); // Saturday
		taproom.setMode('custom');
		taproom.closeDays('2026-01-03', '2026-01-03');
		taproom.data.week[6].from = '17:00';
		taproom.selectDay(3);
		taproom.setMode('custom');
		expect(taproom.entry).toMatchObject({ from: '17:00', to: '23:00' });
	});

	it('changes nothing when the range is wrong', async () => {
		const taproom = await freshTaproom();
		expect(taproom.closeDays('2026-03-02', '2026-03-01')).toEqual({
			ok: false,
			reason: 'reversed'
		});
		expect(stored()).toMatchObject({ month: 0, days: {} });
	});
});

describe('logo', () => {
	const svg = (text: string) => new File([text], 'logo.svg', { type: 'image/svg+xml' });
	const RED =
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="red" d="M0 0h10v10H0z"/></svg>';

	it('saves the logo and puts it in the picture', async () => {
		const taproom = await freshTaproom();
		await taproom.setLogo(svg(RED));
		expect(storedLogo()).toMatch(/^data:image\/svg/);

		await taproom.savePicture();
		const image = await createImageBitmap(vi.mocked(downloadBlob).mock.calls[0][0]);
		const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
		ctx.drawImage(image, 0, 0);
		expect([...ctx.getImageData(1000, 1290, 1, 1).data]).toEqual([255, 0, 0, 255]);
	});

	it('does not save the logo again when something else changes', async () => {
		const taproom = await freshTaproom();
		await taproom.setLogo(svg(RED));
		flushSync();
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		taproom.data.theme = 'sky';
		flushSync();
		expect(setItem.mock.calls.map(([key]) => key)).toEqual([KEY]);
		expect(setItem.mock.calls[0][1]).not.toContain('data:image');

		const reloaded = await freshTaproom();
		expect(reloaded.data.logo).toBe(taproom.data.logo);
	});

	it('removes the logo', async () => {
		const taproom = await freshTaproom();
		await taproom.setLogo(svg(RED));
		taproom.data.logo = '';
		expect(storedLogo()).toBe('');
	});

	it('keeps the old logo and tells the user when the file is bad', async () => {
		const taproom = await freshTaproom();
		await taproom.setLogo(svg(RED));
		const before = storedLogo();
		await taproom.setLogo(svg('hello'));
		expect(storedLogo()).toBe(before);
		expect(toast.error).toHaveBeenCalledOnce();
	});
});

describe('savePicture', () => {
	it.each([
		['post', 1350],
		['story', 1920]
	] as const)('downloads the %s as a PNG with the right name and size', async (format, height) => {
		const taproom = await freshTaproom();
		taproom.data.format = format;
		await taproom.savePicture();

		const [blob, filename] = vi.mocked(downloadBlob).mock.calls[0];
		expect(filename).toBe(`taproom-hours-2026-01-${format}.png`);
		expect(blob.type).toBe('image/png');
		const image = await createImageBitmap(blob);
		expect([image.width, image.height]).toEqual([1080, height]);
		expect(toast.success).toHaveBeenCalledOnce();
		expect(taproom.saving).toBe(false);
	});

	it('tells the user when the browser cannot make the picture', async () => {
		const taproom = await freshTaproom();
		vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(null));
		await taproom.savePicture();
		expect(downloadBlob).not.toHaveBeenCalled();
		expect(toast.error).toHaveBeenCalledOnce();
		expect(taproom.saving).toBe(false);
	});
});
