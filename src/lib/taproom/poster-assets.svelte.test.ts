import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPosterAssets } from './poster-assets';
import { createUsualWeek } from './schedule';
import type { TaproomData } from './storage';
import { day, event } from './test-data';

const poster = (title: string, logo = ''): TaproomData => ({
	year: 2026,
	month: 0,
	format: 'post',
	logo,
	theme: 'bottle',
	clock: '24',
	weekStart: 1,
	week: createUsualWeek(),
	days: { '2026-01-03': day({ events: [event({ title })] }) }
});

const LOGO = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><path d="M0 0h10v10H0z"/></svg>'
)}`;

describe('loadPosterAssets', () => {
	afterEach(() => vi.restoreAllMocks());

	/** The text that the Japanese font was loaded for. */
	const japaneseText = async (title: string) => {
		const load = vi.spyOn(document.fonts, 'load');
		await loadPosterAssets(poster(title));
		return load.mock.calls.filter(([font]) => font.includes('Noto')).map(([, text]) => text);
	};

	it('does not load the Japanese font for English text', async () => {
		expect(await japaneseText('Live music')).toEqual([]);
	});

	it('loads the Japanese font for the Japanese letters only', async () => {
		expect(await japaneseText('Live 麦酒祭')).toEqual(['麦酒祭', '麦酒祭', '麦酒祭']);
	});

	it('reads the same logo only once', async () => {
		const first = await loadPosterAssets(poster('a', LOGO));
		expect(first).toBeInstanceOf(HTMLImageElement);
		expect(await loadPosterAssets(poster('b', LOGO))).toBe(first);
		expect(await loadPosterAssets(poster('b'))).toBeNull();
	});
});
