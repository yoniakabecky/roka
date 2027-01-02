import { isLogo } from './storage';

/** localStorage has about 5 MB for the whole app, so the logo must be small. */
export const MAX_LOGO_BYTES = 500_000;

const toDataUrl = (file: Blob): Promise<string> =>
	new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});

/**
 * Many SVG logos have a viewBox but no size in pixels. Firefox does not draw those on a canvas,
 * so this writes the size of the viewBox into the file.
 */
const withPixelSize = (svgText: string): string => {
	const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
	const svg = doc.documentElement;
	const [, , width, height] = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/);
	if (Number(width) > 0 && Number(height) > 0) {
		svg.setAttribute('width', width);
		svg.setAttribute('height', height);
	}
	return new XMLSerializer().serializeToString(doc);
};

/** Loads a stored logo. Gives null when there is none, or when the browser cannot show it. */
export const loadLogo = async (logo: string): Promise<HTMLImageElement | null> => {
	if (!logo) return null;
	const image = new Image();
	image.src = logo;
	try {
		await image.decode();
	} catch {
		return null;
	}
	return image.naturalWidth && image.naturalHeight ? image : null;
};

/** Turns a picked file into a data URL to store. Throws when it is too big or not a picture. */
export const readLogo = async (file: File): Promise<string> => {
	if (file.size > MAX_LOGO_BYTES) throw new Error('The logo is too big');
	const isSvg = file.type === 'image/svg+xml';
	const logo = await toDataUrl(
		isSvg ? new Blob([withPixelSize(await file.text())], { type: file.type }) : file
	);
	if (!isLogo(logo) || !(await loadLogo(logo))) throw new Error('The logo is not a picture');
	return logo;
};
