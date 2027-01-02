import {
	getDayInfo,
	hoursText,
	listEvents,
	monthEvents,
	monthGrid,
	type TaproomEvent
} from './schedule';
import type { PosterFormat, TaproomData, ThemeName } from './storage';

/** Where a glass is in the picture, as parts of the width and height (0 to 1). */
export type DayBox = { day: number; x: number; y: number; w: number; h: number };

type Theme = {
	bg: string;
	glass: string;
	/** The name of the month */
	title: string;
	text: string;
	foam: string;
	beer: string;
	/** Beer on days with different hours */
	otherBeer: string;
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

export const LATIN_FONT = '"Barlow Semi Condensed"';
export const JAPANESE_FONT = '"Noto Sans JP"';
const POSTER_FONT = `${LATIN_FONT}, ${JAPANESE_FONT}, sans-serif`;
export const TITLE_FONT = 'Shrikhand, "Barlow Semi Condensed", sans-serif';

// The picture has its own colors and English words. They do not follow the app's mode or language.
const THEMES: Record<ThemeName, Theme> = {
	bottle: {
		bg: '#0f4a3c',
		glass: '#1d6151',
		title: '#f5b932',
		text: '#fff8e2',
		foam: '#fff8e2',
		beer: '#f5b932',
		otherBeer: '#e8833a',
		event: '#a3d5f5',
		ink: '#12261f',
		dim: '#b5d3c8'
	},
	stout: {
		bg: '#3a1d1a',
		glass: '#54302b',
		title: '#e39a3b',
		text: '#fff3dd',
		foam: '#fff3dd',
		beer: '#e39a3b',
		otherBeer: '#f7d774',
		event: '#8ed0c0',
		ink: '#24100e',
		dim: '#dfbfb4'
	},
	sky: {
		bg: '#1d4f91',
		glass: '#3266a9',
		title: '#ffd04a',
		text: '#ffffff',
		foam: '#ffffff',
		beer: '#ffd04a',
		otherBeer: '#f2962e',
		event: '#8fe3c0',
		ink: '#0c2447',
		dim: '#c8dcf6'
	},
	// The only bright background, so its text is dark.
	gold: {
		bg: '#fda63a',
		glass: '#e58e20',
		title: '#4a1f00',
		text: '#2b1604',
		foam: '#fffaf0',
		beer: '#ffe169',
		otherBeer: '#dd6a30',
		event: '#9fd8e8',
		ink: '#2b1604',
		dim: '#5c3305'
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

/** The hours and the event band are lower in a low glass, so that the date still has room. */
const HOURS_MIN_HEIGHT = 42;
const HOURS_MAX_HEIGHT = 50;
const BAND_MIN_HEIGHT = 30;
const BAND_MAX_HEIGHT = 40;
/** The sizes of the foam bubbles. */
const FOAM_BUBBLES = [7, 9, 6, 8];
/** How far the foam goes above and below the top of the beer. */
const FOAM_HEIGHT = Math.max(...FOAM_BUBBLES);

/** The event list gets lower rows when the glasses would be lower than this. */
const ROOMY_GLASS_HEIGHT = 118;
const LIST_ROW_MIN_HEIGHT = 60;
const LIST_ROW_MAX_HEIGHT = 70;
const LIST_LABEL_WIDTH = 104;
const LIST_LABEL_HEIGHT = 50;
/** Where the text of an event starts, from the left of its label. */
const LIST_TEXT_LEFT = LIST_LABEL_WIDTH + 18;
/** Space between the last row of glasses and the event list. */
const LIST_GAP_ABOVE = 34;
/** A higher glass looks too thin. A month with four rows then has space left at the bottom. */
const GLASS_MAX_HEIGHT = 190;

const LOGO_MAX_WIDTH = 300;
const LOGO_MAX_HEIGHT = 100;
/** How far the logo goes below the bottom of the list. */
const LOGO_DROP = 14;
/** How much the calendar and the list move up when the list needs the full width. */
const LOGO_ROOM = LOGO_MAX_HEIGHT - LOGO_DROP + 14;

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
	beer: string,
	foam: string
): void => {
	ctx.fillStyle = beer;
	ctx.fillRect(x, top, w, h);
	ctx.fillStyle = foam;
	ctx.fillRect(x, top - 3, w, 7);
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const r = FOAM_BUBBLES[i % FOAM_BUBBLES.length];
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
	const bandHeight = Math.min(BAND_MAX_HEIGHT, Math.max(BAND_MIN_HEIGHT, h * 0.27));
	const bandTop = y + h - bandHeight;
	const hoursHeight = Math.min(HOURS_MAX_HEIGHT, Math.max(HOURS_MIN_HEIGHT, h * 0.4));
	const hoursTop = bandTop - hoursHeight;
	const room = hoursTop - FOAM_HEIGHT - y;
	const dateSize = Math.min(36, (room - 8) / 0.7);
	const dateBase = y + Math.min(35, (room + dateSize * 0.7) / 2);
	// Halfway between the date and the hours. All open days have the same height.
	const beerTop = hoursTop - Math.max(0, hoursTop - dateBase - 16) / 2;
	// The numbers are 22 high. This puts them in the middle between the foam and the event band.
	// The "p" in "pm" goes below the line, so a low glass keeps at least 8 there.
	const hoursBase = bandTop - Math.max(8, (bandTop - beerTop - FOAM_HEIGHT - 22) / 2);

	ctx.save();
	glassPath(ctx, x, y, w, h);
	ctx.fillStyle = theme.glass;
	ctx.fill();
	ctx.clip();
	if (info.open) {
		const beer = info.differentHours ? theme.otherBeer : theme.beer;
		drawBeer(ctx, x, beerTop, w, h, beer, theme.foam);
	}
	if (hasEvent) {
		ctx.fillStyle = theme.event;
		ctx.fillRect(x, bandTop, w, bandHeight);
	}
	ctx.restore();

	drawText(
		ctx,
		String(day),
		center,
		dateBase,
		dateSize,
		info.open || hasEvent ? theme.text : theme.dim,
		{
			weight: 700,
			align: 'center'
		}
	);
	if (hasEvent) {
		// Capital letters are 18 high at this size. This puts them in the middle of the band.
		const base = bandTop + (bandHeight + 18) / 2;
		drawText(ctx, bandLabel(info.events), center, base, 26, theme.ink, {
			weight: 700,
			align: 'center',
			max: w - 28
		});
	}
	const hoursColor = info.open ? theme.ink : theme.dim;
	drawText(ctx, hoursText(info, data.clock), center, hoursBase, info.open ? 31 : 27, hoursColor, {
		weight: info.open ? 700 : 500,
		align: 'center',
		max: w - 24,
		min: 15
	});
};

const allEvents = (data: TaproomData) => listEvents(data, data.year, data.month, data.clock);

/** How many events of the shown month have no room in the list under the calendar. */
export const hiddenEventCount = (data: TaproomData): number =>
	Math.max(0, allEvents(data).length - MAX_LISTED_EVENTS);

/** All typed text in the picture. The browser needs it to load the right Japanese font files. */
export const posterText = (data: TaproomData): string =>
	monthEvents(data, data.year, data.month)
		.flatMap((e) => [e.title, e.short, e.info])
		.join('');

/** The size of the logo in the picture, in its own shape. */
const logoSize = ({ naturalWidth, naturalHeight }: HTMLImageElement): { w: number; h: number } => {
	const scale = Math.min(LOGO_MAX_WIDTH / naturalWidth, LOGO_MAX_HEIGHT / naturalHeight);
	return { w: naturalWidth * scale, h: naturalHeight * scale };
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

	drawText(ctx, MONTHS[data.month], left - 4, top + 102, 136, theme.title, {
		font: TITLE_FONT,
		weight: 400,
		max: inner - 150,
		min: 60
	});
	drawText(ctx, String(data.year), right, top + 102, 54, theme.text, {
		weight: 700,
		align: 'right'
	});

	const listed = allEvents(data).slice(0, MAX_LISTED_EVENTS);
	const listCols = listed.length > MAX_LISTED_EVENTS / 2 ? 2 : 1;
	const listRows = Math.ceil(listed.length / listCols);
	const listGap = 28;
	const logoBox = logo ? logoSize(logo) : null;
	// One column fits next to the logo. Two columns need the full width, so they go above it.
	const logoBeside = logoBox !== null && listCols === 1;
	const logoBelow = logoBox !== null && !logoBeside;
	const listRight = logoBeside ? right - logoBox.w - listGap : right;

	const gap = 12;
	const glassWidth = (inner - gap * 6) / 7;
	const weekdayBase = top + 158;
	const gridTop = weekdayBase + 18;
	const { lead, days, rows } = monthGrid(data.year, data.month, data.weekStart);

	// The list and the glasses share the space from `gridTop` to `listBottom`.
	const listBottom = bottom - (logoBelow ? LOGO_ROOM : 0);
	const steps = Math.max(MIN_LIST_ROWS, listRows) - 1;
	const shared = listBottom - LIST_LABEL_HEIGHT - LIST_GAP_ABOVE - gridTop - gap * (rows - 1);
	const listRowHeight = Math.min(
		LIST_ROW_MAX_HEIGHT,
		Math.max(LIST_ROW_MIN_HEIGHT, (shared - rows * ROOMY_GLASS_HEIGHT) / steps)
	);
	const glassHeight = Math.min(GLASS_MAX_HEIGHT, (shared - steps * listRowHeight) / rows);
	const listTop = gridTop + rows * glassHeight + gap * (rows - 1) + LIST_GAP_ABOVE;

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

	const listWidth = (listRight - left - (listCols - 1) * listGap) / listCols;
	listed.forEach((event, i) => {
		const x = left + Math.floor(i / listRows) * (listWidth + listGap);
		const y = listTop + (i % listRows) * listRowHeight;
		const weekday = WEEKDAYS[new Date(data.year, data.month, event.day).getDay()];
		ctx.fillStyle = theme.event;
		ctx.beginPath();
		ctx.roundRect(x, y, LIST_LABEL_WIDTH, LIST_LABEL_HEIGHT, 8);
		ctx.fill();
		// The number comes first, as in Japanese dates: most readers are Japanese.
		const label =
			event.lastDay > event.day ? `${event.day}–${event.lastDay}` : `${event.day} ${weekday}`;
		drawText(ctx, label, x + LIST_LABEL_WIDTH / 2, y + 35, 31, theme.ink, {
			weight: 700,
			align: 'center',
			max: LIST_LABEL_WIDTH - 8
		});
		// Japanese letters are as high as the font size, so the two lines need space between them.
		const scale = listRowHeight / LIST_ROW_MAX_HEIGHT;
		const middle = y + LIST_LABEL_HEIGHT / 2;
		const titleBase = middle + (event.sub ? -3 * scale : 10);
		drawText(ctx, event.title, x + LIST_TEXT_LEFT, titleBase, Math.round(30 * scale), theme.text, {
			weight: 700,
			max: listWidth - LIST_TEXT_LEFT,
			min: 24
		});
		if (event.sub) {
			drawText(
				ctx,
				event.sub,
				x + LIST_TEXT_LEFT,
				middle + 27 * scale,
				Math.round(24 * scale),
				theme.dim,
				{
					weight: 500,
					max: listWidth - LIST_TEXT_LEFT,
					min: 20
				}
			);
		}
	});
	if (logo && logoBox) {
		const { w, h } = logoBox;
		ctx.drawImage(logo, right - w, bottom + LOGO_DROP - h, w, h);
	}

	return boxes.map(({ day, x, y, w, h }) => ({
		day,
		x: x / width,
		y: y / height,
		w: w / width,
		h: h / height
	}));
};
