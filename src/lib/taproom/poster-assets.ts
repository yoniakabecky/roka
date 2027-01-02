import '@fontsource/shrikhand/400.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
import '@fontsource/barlow-semi-condensed/700.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-sans-jp/600.css';
import '@fontsource/noto-sans-jp/700.css';
import { JAPANESE_FONT, LATIN_FONT, posterText, TITLE_FONT } from './draw-poster';
import { loadLogo } from './logo';
import type { TaproomData } from './storage';

// The English words, numbers and signs that the picture always has.
const LATIN = 'Aa09–…';

/**
 * Waits for the fonts of the picture. A canvas does not load fonts by itself.
 * Noto Sans JP comes in many small files, so the browser needs the text to pick the right ones.
 * It loads only for letters that are not plain English, because the other font has those.
 * A font that fails to load does not stop the picture: the next font in the list is used.
 */
const loadFonts = async (text: string): Promise<void> => {
	const notEnglish = text.replace(/[ -~]/g, '');
	await Promise.allSettled([
		document.fonts.load(`400 100px ${TITLE_FONT}`, LATIN),
		...[500, 600, 700].flatMap((weight) => [
			document.fonts.load(`${weight} 30px ${LATIN_FONT}`, LATIN + text),
			...(notEnglish ? [document.fonts.load(`${weight} 30px ${JAPANESE_FONT}`, notEnglish)] : [])
		])
	]);
};

// The picture is drawn on each typed letter, and a logo can be large, so the last one stays here.
let lastLogo = { source: '', image: loadLogo('') };

/** Loads all that `drawPoster` needs, and gives the logo. */
export const loadPosterAssets = async (data: TaproomData): Promise<HTMLImageElement | null> => {
	if (lastLogo.source !== data.logo) {
		lastLogo = { source: data.logo, image: loadLogo(data.logo) };
	}
	const [logo] = await Promise.all([lastLogo.image, loadFonts(posterText(data))]);
	return logo;
};
