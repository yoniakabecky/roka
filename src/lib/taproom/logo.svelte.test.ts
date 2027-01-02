import { describe, it, expect } from 'vitest';
import { loadLogo, MAX_LOGO_BYTES, readLogo } from './logo';

const svgFile = (attributes: string) =>
	new File(
		[`<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect width="40" height="10"/></svg>`],
		'logo.svg',
		{ type: 'image/svg+xml' }
	);

describe('readLogo', () => {
	it('gives an SVG without a size the size of its viewBox', async () => {
		// Firefox cannot draw an SVG without a width and a height on a canvas.
		const logo = await readLogo(svgFile('viewBox="0 0 400 100"'));
		const svg = atob(logo.split(',')[1]);
		expect(logo).toMatch(/^data:image\/svg\+xml/);
		expect(svg).toContain('width="400"');
		expect(svg).toContain('height="100"');
	});

	it('replaces a size in percent, and keeps a size in pixels without a viewBox', async () => {
		const percent = await loadLogo(
			await readLogo(svgFile('width="100%" height="100%" viewBox="0 0 400 100"'))
		);
		expect([percent?.naturalWidth, percent?.naturalHeight]).toEqual([400, 100]);
		const pixels = await loadLogo(await readLogo(svgFile('width="60" height="30"')));
		expect([pixels?.naturalWidth, pixels?.naturalHeight]).toEqual([60, 30]);
	});

	it('refuses a file that is not a picture', async () => {
		const text = new File(['hello'], 'logo.svg', { type: 'image/svg+xml' });
		await expect(readLogo(text)).rejects.toThrow();
		const broken = new File(['hello'], 'logo.png', { type: 'image/png' });
		await expect(readLogo(broken)).rejects.toThrow();
	});

	it('refuses a picture without a picture type, because it would be lost after a reload', async () => {
		const canvas = new OffscreenCanvas(2, 2);
		canvas.getContext('2d');
		const png = await canvas.convertToBlob();
		await expect(readLogo(new File([png], 'logo.png', { type: 'image/png' }))).resolves.toMatch(
			/^data:image\/png/
		);
		await expect(readLogo(new File([png], 'logo'))).rejects.toThrow();
	});

	it('refuses a file that is too big', async () => {
		const big = new File([new Uint8Array(MAX_LOGO_BYTES + 1)], 'logo.png', { type: 'image/png' });
		await expect(readLogo(big)).rejects.toThrow();
	});
});

describe('loadLogo', () => {
	it('is null without a logo or with a broken one', async () => {
		expect(await loadLogo('')).toBeNull();
		expect(await loadLogo('data:image/png;base64,AAAA')).toBeNull();
	});
});
