import { describe, it, expect } from 'vitest';
import { bandLabel, drawPoster, hiddenEventCount, posterText } from './draw-poster';
import { createUsualWeek, type DayEntry, type TaproomEvent } from './schedule';
import type { TaproomData } from './storage';

const event = (over: Partial<TaproomEvent> = {}): TaproomEvent => ({
	title: 'Live music night',
	short: '',
	time: '19:00',
	end: '',
	info: '',
	...over
});

const day = (over: Partial<DayEntry> = {}): DayEntry => ({
	mode: 'usual',
	from: '15:00',
	to: '22:00',
	events: [],
	...over
});

const poster = (over: Partial<TaproomData> = {}): TaproomData => ({
	year: 2026,
	month: 0,
	format: 'post',
	logo: '',
	theme: 'bottle',
	clock: '24',
	weekStart: 1,
	week: createUsualWeek(),
	days: {},
	...over
});

/** One event on each of the first `count` days. */
const daysWithEvents = (count: number): TaproomData['days'] =>
	Object.fromEntries(
		Array.from({ length: count }, (_, i) => [
			`2026-01-${String(i + 1).padStart(2, '0')}`,
			day({ events: [event({ title: `Event ${i + 1}` })] })
		])
	);

/** Records the text and the filled boxes. Letters are all half as wide as the font size. */
const draw = (data: TaproomData, logo?: { naturalWidth: number; naturalHeight: number }) => {
	const images: { x: number; y: number; w: number; h: number }[] = [];
	const texts: { text: string; x: number; y: number; color: string; font: string }[] = [];
	const rects: { x: number; y: number; w: number; h: number; color: string }[] = [];
	const noop = () => {};
	const ctx = {
		canvas: { width: 0, height: 0 },
		font: '',
		fillStyle: '',
		textAlign: 'left',
		measureText: (s: string) => ({
			width: ([...s].length * Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1])) / 2
		}),
		fillText: (text: string, x: number, y: number) =>
			void texts.push({ text, x, y, color: ctx.fillStyle, font: ctx.font }),
		fillRect: (x: number, y: number, w: number, h: number) =>
			void rects.push({ x, y, w, h, color: ctx.fillStyle }),
		...Object.fromEntries(
			['beginPath', 'moveTo', 'lineTo', 'arcTo', 'arc', 'closePath', 'fill', 'clip'].map((k) => [
				k,
				noop
			])
		),
		roundRect: noop,
		drawImage: (_: unknown, x: number, y: number, w: number, h: number) =>
			void images.push({ x, y, w, h }),
		save: noop,
		restore: noop
	};
	const boxes = drawPoster(
		ctx as unknown as CanvasRenderingContext2D,
		data,
		logo as HTMLImageElement | undefined
	);
	/** Text drawn inside the glass of this day, from top to bottom. */
	const glass = (d: number) => {
		const box = boxes[d - 1];
		const [W, H] = [ctx.canvas.width, ctx.canvas.height];
		return texts
			.filter(
				(t) =>
					t.x > box.x * W &&
					t.x < (box.x + box.w) * W &&
					t.y > box.y * H &&
					t.y < (box.y + box.h) * H
			)
			.sort((a, b) => a.y - b.y)
			.map((t) => t.text);
	};
	/** Colors and sizes in the glass of this day, without the date. */
	const look = (d: number) => {
		const { x, y, w, h } = boxes[d - 1];
		const [left, top] = [x * ctx.canvas.width, y * ctx.canvas.height];
		const inGlass = (p: { x: number; y: number }) =>
			p.x >= left - 1 &&
			p.x < left + w * ctx.canvas.width &&
			p.y >= top - 1 &&
			p.y < top + h * ctx.canvas.height;
		return {
			rects: rects.filter(inGlass).map((r) => [r.color, Math.round(r.y - top)]),
			texts: texts
				.filter(inGlass)
				.map((t) => [t.text === String(d) ? 'date' : t.text, t.color, Math.round(t.y - top)])
		};
	};
	const colorOf = (text: string) => texts.find((t) => t.text === text)!.color;
	const weightOf = (text: string) => texts.find((t) => t.text === text)!.font.split(' ')[0];
	return {
		colorOf,
		weightOf,
		look,
		boxes,
		canvas: ctx.canvas,
		texts: texts.map((t) => t.text),
		lines: texts,
		rects,
		glass,
		images
	};
};

const BEER = '#f5b932';
const OTHER_BEER = '#e8833a';
const BEERS = [BEER, OTHER_BEER];

/** WCAG contrast of two '#rrggbb' colors, from 1 to 21. */
const contrast = (a: string, b: string): number => {
	const light = (hex: string) => {
		const [r, g, blue] = [1, 3, 5].map((i) => {
			const c = parseInt(hex.slice(i, i + 2), 16) / 255;
			return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
	};
	const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
	return (high + 0.05) / (low + 0.05);
};

describe('bandLabel', () => {
	it('uses the short name, or EVENT when there is none', () => {
		expect(bandLabel([event({ short: 'Music' })])).toBe('Music');
		expect(bandLabel([event({ short: ' ' })])).toBe('EVENT');
	});

	it('counts two or more events', () => {
		expect(bandLabel([event(), event()])).toBe('2 events');
	});
});

describe('drawPoster', () => {
	it.each([
		['post', 1350],
		['story', 1920]
	] as const)('makes a %s 1080 wide and %i high', (format, height) => {
		expect(draw(poster({ format })).canvas).toEqual({ width: 1080, height });
	});

	it('returns one box for each day, inside the picture and without overlap', () => {
		const { boxes } = draw(poster());
		expect(boxes.map((b) => b.day)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
		for (const b of boxes) {
			expect(b.x).toBeGreaterThan(0);
			expect(b.y).toBeGreaterThan(0);
			expect(b.x + b.w).toBeLessThan(1);
			expect(b.y + b.h).toBeLessThan(1);
		}
		expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].w);
	});

	it('moves the first day when the week starts on Sunday', () => {
		// January 2026 starts on a Thursday.
		const monday = draw(poster({ weekStart: 1 }));
		const sunday = draw(poster({ weekStart: 0 }));
		expect(sunday.boxes[0].x).toBeGreaterThan(monday.boxes[0].x);
		expect(monday.texts.indexOf('Mon')).toBeLessThan(monday.texts.indexOf('Sun'));
		expect(sunday.texts.indexOf('Sun')).toBeLessThan(sunday.texts.indexOf('Mon'));
	});

	it('keeps six rows above the event list', () => {
		const days = Object.fromEntries(
			Object.entries(daysWithEvents(8)).map(([k, v]) => [k.replace('-01-', '-08-'), v])
		);
		const { boxes, texts } = draw(poster({ month: 7, days }));
		expect(new Set(boxes.map((b) => b.y)).size).toBe(6);
		expect(Math.max(...boxes.map((b) => b.y + b.h)) * 1350).toBeLessThan(1350 - 50 - 4 * 60);
		expect(texts).toContain('Event 8');
	});

	it('writes the month and the year', () => {
		const { texts } = draw(poster());
		expect(texts).toEqual(expect.arrayContaining(['January', '2026']));
	});

	it('writes the date before the weekday in the event list, as in Japan', () => {
		const { texts } = draw(poster({ days: { '2026-01-03': day({ events: [event()] }) } }));
		expect(texts).toContain('3 Sat');
	});

	it('writes an event of more than one day on one line, and in each glass', () => {
		const festival = event({ title: 'Festival', lastDay: '2026-01-04' });
		const { texts, glass } = draw(poster({ days: { '2026-01-03': day({ events: [festival] }) } }));
		expect(texts).toContain('3–4');
		expect(texts.filter((t) => t === 'Festival')).toHaveLength(1);
		for (const d of [3, 4]) expect(glass(d)).toContain('EVENT');
	});

	it('writes the year as bold as the dates', () => {
		const { weightOf } = draw(poster());
		expect(weightOf('2026')).toBe(weightOf('16'));
	});

	describe('space around the hours', () => {
		/** The space between the foam, the hours and the event on day 6. Numbers are 22 high. */
		const space = (month: number, count: number, logo?: Parameters<typeof draw>[1]) => {
			const entry = { mode: 'custom', from: '12:00', to: '18:00' } as const;
			const days = Object.fromEntries(
				Array.from({ length: count }, (_, i) => [
					`2027-${String(month + 1).padStart(2, '0')}-${String(i + 6).padStart(2, '0')}`,
					day({ ...entry, events: [event()] })
				])
			);
			const { rects, texts } = draw(poster({ year: 2027, month, days }), logo).look(6);
			const [beerTop, , bandTop] = rects.map(([, y]) => Number(y));
			const base = Number(texts.find(([text]) => text === '12–18')![2]);
			// The foam goes 9 below the top of the beer.
			return { above: base - 22 - (beerTop + 9), below: bandTop - base };
		};

		it.each([
			['four', 1],
			['five', 0],
			['six', 4]
		])('is the same above and below in a month with %s rows', (_, month) => {
			const { above, below } = space(month, 4);
			expect(above).toBeGreaterThanOrEqual(8);
			expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
		});

		it('has room for the low part of the "p" in "pm" in the lowest glass', () => {
			const { below } = space(4, 8, { naturalWidth: 50, naturalHeight: 50 });
			expect(below).toBeGreaterThanOrEqual(8);
		});
	});

	it.each([
		['five rows and 2 events', 0, 2],
		['six rows and 4 events', 7, 4],
		['six rows and 8 events', 7, 8]
	])('keeps Japanese lines apart in the event list with %s', (_, month, count) => {
		const days = Object.fromEntries(
			Array.from({ length: count }, (_, i) => [
				`2026-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
				day({ events: [event({ title: `麦酒祭${i}`, info: `公園${i}`, time: '' })] })
			])
		);
		const { lines } = draw(poster({ month, days }), { naturalWidth: 50, naturalHeight: 50 });
		/** Japanese letters fill the full font size, and 12% of it is below the line. */
		const box = (text: string) => {
			const { y, font } = lines.find((t) => t.text === text)!;
			const size = Number(/([\d.]+)px/.exec(font)![1]);
			return { top: y - size * 0.88, bottom: y + size * 0.12 };
		};
		expect(box('公園0').top - box('麦酒祭0').bottom).toBeGreaterThanOrEqual(3);
		expect(box('麦酒祭1').top - box('公園0').bottom).toBeGreaterThanOrEqual(8);
	});

	it('writes date, hours, then event in each glass', () => {
		const { glass } = draw(
			poster({
				days: {
					'2026-01-03': day({ events: [event({ short: 'Music' })] }),
					'2026-01-04': day({ mode: 'closed', events: [event(), event()] }),
					'2026-01-08': day({ mode: 'closed' })
				}
			})
		);
		expect(glass(1)).toEqual(['1', '15–22']);
		expect(glass(3)).toEqual(['3', '12–23', 'Music']);
		expect(glass(4)).toEqual(['4', 'Closed', '2 events']);
		expect(glass(5)).toEqual(['5', 'Closed']);
		expect(glass(8)).toEqual(['8', 'Closed']);
	});

	it('fills every open day to the same height, with or without an event', () => {
		const { look } = draw(
			poster({
				days: {
					'2026-01-08': day({ mode: 'custom', from: '15:00', to: '18:00' }),
					'2026-01-09': day({ mode: 'custom', from: '12:00', to: '00:00' }),
					'2026-01-10': day({ events: [event()] }),
					'2026-01-11': day({ mode: 'closed' })
				}
			})
		);
		const beer = (d: number) => look(d).rects.find(([color]) => BEERS.includes(String(color)))?.[1];
		expect(beer(8)).toBeDefined();
		expect(beer(9)).toEqual(beer(8));
		expect(beer(10)).toEqual(beer(8));
		expect(beer(11)).toBeUndefined();
	});

	it('gives the event band space above and below its text, less in a low glass', () => {
		const EVENT_COLOR = '#a3d5f5';
		const band = (data: TaproomData) => {
			const { look, boxes } = draw(data);
			const top = look(3).rects.find(([color]) => color === EVENT_COLOR)![1] as number;
			const text = look(3).texts.find(([text]) => text === 'EVENT')![2] as number;
			const height = boxes[2].h * 1350 - top;
			// Capital letters are about 18 high at this font size.
			return { above: text - 18 - top, below: top + height - text };
		};
		const roomy = band(poster({ days: { '2026-01-03': day({ events: [event()] }) } }));
		expect(roomy.above).toBeGreaterThanOrEqual(10);
		expect(Math.abs(roomy.above - roomy.below)).toBeLessThanOrEqual(1);

		const days = Object.fromEntries(
			Object.entries(daysWithEvents(8)).map(([k, v]) => [k.replace('-01-', '-08-'), v])
		);
		const low = band(poster({ month: 7, days }));
		expect(low.above).toBeGreaterThanOrEqual(5);
		expect(low.above).toBeLessThan(roomy.above);
	});

	it.each(['bottle', 'stout', 'sky', 'gold'] as const)(
		'has text that is easy to read in %s',
		(theme) => {
			const days = {
				'2026-01-02': day({ mode: 'custom', from: '01:00', to: '02:00', events: [event()] })
			};
			const { rects, colorOf, look } = draw(poster({ theme, days }));
			const background = rects[0].color;
			// Large text needs a contrast of 3.
			for (const text of ['January', '2026', 'Mon', 'Live music night']) {
				expect(contrast(colorOf(text), background), text).toBeGreaterThan(3);
			}
			const ink = colorOf('EVENT');
			for (const [color] of look(2).rects.filter(([, y]) => Number(y) > 40)) {
				expect(contrast(ink, String(color))).toBeGreaterThan(3);
			}
		}
	);

	it.each(['bottle', 'stout', 'sky', 'gold'] as const)(
		'has an event color that is far from both beer colors in %s',
		(theme) => {
			const custom = day({ mode: 'custom', from: '01:00', to: '02:00', events: [event()] });
			const { look } = draw(
				poster({ theme, days: { '2026-01-02': custom, '2026-01-03': day({ events: [event()] }) } })
			);
			const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
			for (const d of [2, 3]) {
				// Drawn in this order: beer, foam, event.
				const [beer, , band] = look(d).rects.map(([color]) => rgb(String(color)));
				expect(Math.hypot(...beer.map((c, i) => c - band[i]))).toBeGreaterThan(125);
			}
		}
	);

	it('uses another beer color on a day with different hours', () => {
		const { look } = draw(
			poster({ days: { '2026-01-08': day({ mode: 'custom', from: '12:00', to: '18:00' }) } })
		);
		const colors = (d: number) => look(d).rects.map(([color]) => color);
		expect(colors(7)).toContain(BEER);
		expect(colors(8)).toContain(OTHER_BEER);
		expect(colors(8)).not.toContain(BEER);
	});

	it('keeps the hours on the same line, with or without an event', () => {
		const { look } = draw(poster({ days: { '2026-01-08': day({ events: [event()] }) } }));
		const hoursLine = (d: number) => look(d).texts.find(([text]) => text === '15–22');
		expect(hoursLine(8)).toBeDefined();
		expect(hoursLine(8)).toEqual(hoursLine(7));
	});

	it('keeps room for two events in the list, so the glasses do not move', () => {
		const empty = draw(poster()).boxes;
		expect(draw(poster({ days: daysWithEvents(2) })).boxes).toEqual(empty);
		// Two list rows of 60 are free above the bottom edge.
		expect(Math.max(...empty.map((b) => b.y + b.h)) * 1350).toBeLessThan(1350 - 50 - 2 * 60);
	});

	it('shortens a name that is too long', () => {
		const { glass } = draw(
			poster({ days: { '2026-01-03': day({ events: [event({ short: 'W'.repeat(14) })] }) } })
		);
		expect(glass(3)[2]).toMatch(/^W+…$/);
	});

	it('draws a day closed by hand like a day the usual week closes', () => {
		// January 5 is a Monday, closed in the usual week. January 8 is a Thursday.
		const { look } = draw(poster({ days: { '2026-01-08': day({ mode: 'closed' }) } }));
		expect(look(8)).toEqual(look(5));
	});

	it('lists 8 events at most, and no closed days', () => {
		const { texts } = draw(
			poster({ days: { ...daysWithEvents(9), '2026-01-20': day({ mode: 'closed' }) } })
		);
		expect(texts).toContain('Event 8');
		expect(texts).not.toContain('Event 9');
		expect(texts).not.toContain('20 Tue');
	});
});

describe('logo', () => {
	const augustWithEvents = Object.fromEntries(
		Object.entries(daysWithEvents(8)).map(([k, v]) => [k.replace('-01-', '-08-'), v])
	);

	it.each([
		['wide', 1000, 100],
		['square', 50, 50],
		['tall', 100, 1000]
	])('draws a %s logo at the bottom right in its own shape', (_, naturalWidth, naturalHeight) => {
		const { images } = draw(poster(), { naturalWidth, naturalHeight });
		expect(images).toHaveLength(1);
		const [{ x, y, w, h }] = images;
		expect(w / h).toBeCloseTo(naturalWidth / naturalHeight);
		expect(x + w).toBeCloseTo(1080 - 56);
		expect(x).toBeGreaterThan(1080 / 2);
		expect(y + h).toBeLessThan(1350);
	});

	it('is next to a list of 4 events or fewer, so the glasses stay big', () => {
		for (const count of [0, 4]) {
			const data = poster({ days: daysWithEvents(count) });
			const withLogo = draw(data, { naturalWidth: 50, naturalHeight: 50 });
			expect(withLogo.boxes).toEqual(draw(data).boxes);
			const lastGlass = Math.max(...withLogo.boxes.map((b) => b.y + b.h)) * 1350;
			expect(withLogo.images[0].y).toBeGreaterThan(lastGlass);
		}
	});

	it.each([
		['four rows', 2027, 1, 'post', '2 Tue'],
		['five rows', 2026, 0, 'post', '2 Fri'],
		['six rows', 2026, 7, 'post', '2 Sun'],
		['four rows in a story', 2027, 1, 'story', '2 Tue']
	] as const)(
		'has the event list right under the glasses with %s',
		(_, year, month, format, label) => {
			const key = `${year}-${String(month + 1).padStart(2, '0')}-02`;
			const { lines, boxes, canvas } = draw(
				poster({ year, month, format, days: { [key]: day({ events: [event()] }) } })
			);
			const lastGlass = Math.max(...boxes.map((b) => b.y + b.h)) * canvas.height;
			// The text of a label is 35 below the top of the label.
			expect(lines.find((t) => t.text === label)!.y - 35 - lastGlass).toBeCloseTo(34);
		}
	);

	it('ends the event list at the bottom edge, so that no space is lost', () => {
		const { lines } = draw(poster({ days: daysWithEvents(2) }));
		// The text of a label is 15 above the bottom of the label.
		expect(lines.find((t) => t.text === '2 Fri')!.y + 15).toBe(1350 - 50);
	});

	it('shortens long event text so that it does not touch the logo', () => {
		const title = 'W'.repeat(60);
		const info = 'M'.repeat(70);
		const data = poster({
			days: { '2026-01-02': day({ events: [event({ title, info, time: '' })] }) }
		});
		expect(draw(data).texts).toEqual(expect.arrayContaining([title, info]));
		const { texts } = draw(data, { naturalWidth: 1000, naturalHeight: 100 });
		expect(texts.find((t) => t.startsWith('WW'))).toMatch(/^W+…$/);
		expect(texts.find((t) => t.startsWith('MM'))).toMatch(/^M+…$/);
	});

	it('stays below the glasses and the full event list', () => {
		const data = poster({ month: 7, days: augustWithEvents });
		const { images, boxes } = draw(data, { naturalWidth: 50, naturalHeight: 50 });
		// Four list rows of 60, above the logo.
		const lastGlass = Math.max(...boxes.map((b) => b.y + b.h)) * 1350;
		expect(images[0].y - lastGlass).toBeGreaterThan(4 * 60);
	});

	it('leaves the picture as it was when there is no logo', () => {
		expect(draw(poster()).images).toEqual([]);
	});
});

describe('hiddenEventCount', () => {
	it('counts the events that do not fit in the list', () => {
		expect(hiddenEventCount(poster({ days: daysWithEvents(8) }))).toBe(0);
		expect(hiddenEventCount(poster({ days: daysWithEvents(11) }))).toBe(3);
	});
});

describe('posterText', () => {
	it('has every typed text in the picture, for the font check', () => {
		const days = {
			'2026-01-03': day({ events: [event({ title: '生演奏', short: '音楽', info: '無料' })] })
		};
		const text = posterText(poster({ days }));
		for (const part of ['生演奏', '音楽', '無料']) expect(text).toContain(part);
	});
});
