import { getDayInfo, hoursText, listEvents, monthGrid, type TaproomEvent } from './schedule';
import type { PosterFormat, TaproomData, ThemeName } from './storage';

/** Where a glass is in the picture, as parts of the width and height (0 to 1). */
export type DayBox = { day: number; x: number; y: number; w: number; h: number };

type Theme = {
	bg: string;
	glass: string;
	foam: string;
	beer: string;
	event: string;
	ink: string;
	dim: string;
};

export const MAX_LISTED_EVENTS = 8;
/** The list always has room for this many rows, so the first events do not move the glasses. */
const MIN_LIST_ROWS = 2;

export const POSTER_SIZE: Record<PosterFormat, { width: number; height: number }> = {
	post: { width: 1080, height: 1350 },
	story: { width: 1080, height: 1920 }
};

export const POSTER_FONT = '"Barlow Semi Condensed", "Noto Sans JP", sans-serif';
export const TITLE_FONT = 'Shrikhand, "Barlow Semi Condensed", sans-serif';

// The picture has its own colors and English words. They do not follow the app's mode or language.
const THEMES: Record<ThemeName, Theme> = {
	bottle: {
		bg: '#0f4a3c',
		glass: '#1d6151',
		foam: '#fff8e2',
		beer: '#f5b932',
		event: '#f58fa3',
		ink: '#12261f',
		dim: '#b5d3c8'
	},
	stout: {
		bg: '#3a1d1a',
		glass: '#54302b',
		foam: '#fff3dd',
		beer: '#e39a3b',
		event: '#8ed0c0',
		ink: '#24100e',
		dim: '#dfbfb4'
	},
	sky: {
		bg: '#1d4f91',
		glass: '#3266a9',
		foam: '#ffffff',
		beer: '#ffd04a',
		event: '#ff9d8a',
		ink: '#0c2447',
		dim: '#c8dcf6'
	}
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

const HOURS_HEIGHT = 42;
const BAND_HEIGHT = 30;
/** How far the foam goes above the beer. */
const FOAM_HEIGHT = 9;

const LOGO_MAX_WIDTH = 300;
const LOGO_MAX_HEIGHT = 100;
/** How much the calendar and the list move up to make room for a logo. */
const LOGO_ROOM = 90;

type TextOptions = {
	font?: string;
	weight?: number;
	align?: CanvasTextAlign;
	/** Widest the text can be. It gets smaller down to `min`, and then shorter. */
	max?: number;
	min?: number;
};

const drawText = (
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	size: number,
	color: string,
	{ font = POSTER_FONT, weight = 600, align = 'left', max = Infinity, min = 20 }: TextOptions = {}
): void => {
	const fits = (s: string) => ctx.measureText(s).width <= max;
	const setSize = (px: number) => (ctx.font = `${weight} ${px}px ${font}`);

	ctx.textAlign = align;
	ctx.fillStyle = color;
	setSize(size);
	while (!fits(text) && size > min) setSize(--size);

	let shown = text;
	if (!fits(text)) {
		const chars = [...text];
		while (chars.length && !fits(chars.join('') + '…')) chars.pop();
		shown = chars.join('') + '…';
	}
	ctx.fillText(shown, x, y);
};

const glassPath = (
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number
): void => {
	const taper = 9;
	const radius = 12;
	ctx.beginPath();
	ctx.moveTo(x, y);
	ctx.lineTo(x + w, y);
	ctx.arcTo(x + w - taper, y + h, x + taper, y + h, radius);
	ctx.arcTo(x + taper, y + h, x, y, radius);
	ctx.closePath();
};

const drawBeer = (
	ctx: CanvasRenderingContext2D,
	x: number,
	top: number,
	w: number,
	h: number,
	theme: Theme
): void => {
	ctx.fillStyle = theme.beer;
	ctx.fillRect(x, top, w, h);
	ctx.fillStyle = theme.foam;
	ctx.fillRect(x, top - 3, w, 7);
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const r = [7, 9, 6, 8][i % 4];
		const cx = x + 6 + (i * (w - 12)) / 7;
		ctx.moveTo(cx + r, top);
		ctx.arc(cx, top, r, 0, Math.PI * 2);
	}
	ctx.fill();
};

/** The glass shows this for an event without a short name, in both app languages. */
export const DEFAULT_SHORT_NAME = 'EVENT';

/** Text for the event band in a glass. */
export const bandLabel = (events: TaproomEvent[]): string =>
	events.length > 1 ? `${events.length} events` : events[0].short.trim() || DEFAULT_SHORT_NAME;

const drawDay = (
	ctx: CanvasRenderingContext2D,
	data: TaproomData,
	{ day, x, y, w, h }: DayBox,
	theme: Theme
): void => {
	const info = getDayInfo(data, data.year, data.month, day);
	const hasEvent = info.events.length > 0;
	const center = x + w / 2;

	// Three layers from top to bottom: date, hours, event. The event layer stays empty without an
	// event, so the hours are on the same line in all glasses.
	const bandTop = y + h - BAND_HEIGHT;
	const hoursTop = bandTop - HOURS_HEIGHT;
	const room = hoursTop - FOAM_HEIGHT - y;
	const dateSize = Math.min(36, (room - 8) / 0.7);
	const dateBase = y + Math.min(35, (room + dateSize * 0.7) / 2);

	ctx.save();
	glassPath(ctx, x, y, w, h);
	ctx.fillStyle = theme.glass;
	ctx.fill();
	ctx.clip();
	if (info.open) {
		// Halfway between the date and the hours. All open days have the same height.
		const beerTop = hoursTop - Math.max(0, hoursTop - dateBase - 16) / 2;
		drawBeer(ctx, x, beerTop, w, h, theme);
	}
	if (hasEvent) {
		ctx.fillStyle = theme.event;
		ctx.fillRect(x, bandTop, w, BAND_HEIGHT);
	}
	ctx.restore();

	drawText(
		ctx,
		String(day),
		center,
		dateBase,
		dateSize,
		info.open || hasEvent ? theme.foam : theme.dim,
		{
			weight: 700,
			align: 'center'
		}
	);
	if (hasEvent) {
		drawText(ctx, bandLabel(info.events), center, bandTop + 24, 26, theme.ink, {
			weight: 700,
			align: 'center',
			max: w - 28
		});
	}
	const hoursColor = info.open ? theme.ink : theme.dim;
	drawText(
		ctx,
		hoursText(info, data.clock),
		center,
		bandTop - 10,
		info.open ? 31 : 27,
		hoursColor,
		{
			weight: info.open ? 700 : 500,
			align: 'center',
			max: w - 24,
			min: 15
		}
	);
};

const allEvents = (data: TaproomData) => listEvents(data, data.year, data.month, data.clock);

/** How many events of the shown month have no room in the list under the calendar. */
export const hiddenEventCount = (data: TaproomData): number =>
	Math.max(0, allEvents(data).length - MAX_LISTED_EVENTS);

/** All typed text in the picture. The browser needs it to load the right Japanese font files. */
export const posterText = (data: TaproomData): string => {
	const { days } = monthGrid(data.year, data.month, data.weekStart);
	const events = Array.from(
		{ length: days },
		(_, i) => getDayInfo(data, data.year, data.month, i + 1).events
	).flat();
	return events.flatMap((e) => [e.title, e.short, e.info]).join('');
};

/** Draws the logo in the bottom right corner. */
const drawLogo = (
	ctx: CanvasRenderingContext2D,
	logo: HTMLImageElement,
	right: number,
	bottom: number
): void => {
	const { naturalWidth, naturalHeight } = logo;
	const scale = Math.min(LOGO_MAX_WIDTH / naturalWidth, LOGO_MAX_HEIGHT / naturalHeight);
	const w = naturalWidth * scale;
	const h = naturalHeight * scale;
	ctx.drawImage(logo, right - w, bottom - h, w, h);
};

/** Sets the canvas size, draws the picture, and returns the place of each day for clicks. */
export const drawPoster = (
	ctx: CanvasRenderingContext2D,
	data: TaproomData,
	logo: HTMLImageElement | null = null
): DayBox[] => {
	const theme = THEMES[data.theme];
	const { width, height } = POSTER_SIZE[data.format];
	const story = data.format === 'story';
	ctx.canvas.width = width;
	ctx.canvas.height = height;
	ctx.fillStyle = theme.bg;
	ctx.fillRect(0, 0, width, height);

	// Instagram puts its own buttons over the top and bottom of a story.
	const left = 56;
	const right = width - 56;
	const top = story ? 240 : 56;
	const bottom = height - (story ? 300 : 50);
	const inner = right - left;

	drawText(ctx, MONTHS[data.month], left - 4, top + 102, 136, theme.beer, {
		font: TITLE_FONT,
		weight: 400,
		max: inner - 150,
		min: 60
	});
	drawText(ctx, String(data.year), right, top + 102, 54, theme.foam, { align: 'right' });

	const listed = allEvents(data).slice(0, MAX_LISTED_EVENTS);
	const listCols = listed.length > 4 ? 2 : 1;
	const listRows = Math.ceil(listed.length / listCols);
	const listRowHeight = 60;
	const listHeight = Math.max(MIN_LIST_ROWS, listRows) * listRowHeight + 20;
	const listTop = bottom + 10 - (logo ? LOGO_ROOM : 0) - listHeight;

	const gap = 12;
	const glassWidth = (inner - gap * 6) / 7;
	const weekdayBase = top + 158;
	const gridTop = weekdayBase + 18;
	const { lead, days, rows } = monthGrid(data.year, data.month, data.weekStart);
	const glassHeight = Math.min(190, (listTop - 14 - gridTop - gap * (rows - 1)) / rows);

	for (let col = 0; col < 7; col++) {
		const center = left + col * (glassWidth + gap) + glassWidth / 2;
		const weekday = WEEKDAYS[(col + data.weekStart) % 7];
		drawText(ctx, weekday, center, weekdayBase, 29, theme.dim, { align: 'center' });
	}

	const boxes = Array.from({ length: days }, (_, i): DayBox => {
		const place = lead + i;
		return {
			day: i + 1,
			x: left + (place % 7) * (glassWidth + gap),
			y: gridTop + Math.floor(place / 7) * (glassHeight + gap),
			w: glassWidth,
			h: glassHeight
		};
	});
	for (const box of boxes) drawDay(ctx, data, box, theme);

	const listGap = 28;
	const listWidth = (inner - (listCols - 1) * listGap) / listCols;
	listed.forEach((event, i) => {
		const x = left + Math.floor(i / listRows) * (listWidth + listGap);
		const y = listTop + 20 + (i % listRows) * listRowHeight;
		const weekday = WEEKDAYS[new Date(data.year, data.month, event.day).getDay()];
		ctx.fillStyle = theme.event;
		ctx.beginPath();
		ctx.roundRect(x, y, 104, 50, 8);
		ctx.fill();
		drawText(ctx, `${weekday} ${event.day}`, x + 52, y + 35, 31, theme.ink, {
			weight: 700,
			align: 'center',
			max: 96
		});
		drawText(ctx, event.title, x + 122, y + (event.sub ? 21 : 35), 32, theme.foam, {
			weight: 700,
			max: listWidth - 122,
			min: 25
		});
		if (event.sub) {
			drawText(ctx, event.sub, x + 122, y + 48, 26, theme.dim, {
				weight: 500,
				max: listWidth - 122,
				min: 22
			});
		}
	});
	if (logo) drawLogo(ctx, logo, right, bottom + 14);

	return boxes.map(({ day, x, y, w, h }) => ({
		day,
		x: x / width,
		y: y / height,
		w: w / width,
		h: h / height
	}));
};
