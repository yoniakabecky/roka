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
	const texts: { text: string; x: number; y: number; color: string }[] = [];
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
			void texts.push({ text, x, y, color: ctx.fillStyle }),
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
	return { look, boxes, canvas: ctx.canvas, texts: texts.map((t) => t.text), rects, glass, images };
};

const BEER = '#f5b932';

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
		const beer = (d: number) => look(d).rects.find(([color]) => color === BEER);
		expect(beer(8)).toBeDefined();
		expect(beer(9)).toEqual(beer(8));
		expect(beer(10)).toEqual(beer(8));
		expect(beer(11)).toBeUndefined();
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
		expect(texts).not.toContain('Tue 20');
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
