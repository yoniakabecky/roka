import '@fontsource/shrikhand/400.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
import '@fontsource/barlow-semi-condensed/700.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-sans-jp/600.css';
import '@fontsource/noto-sans-jp/700.css';
import { POSTER_FONT, TITLE_FONT } from './draw-poster';

// The English words, numbers and signs that the picture always has.
const LATIN = 'Aa09–…';

/**
 * Waits for the fonts of the picture. A canvas does not load fonts by itself.
 * Noto Sans JP comes in many small files, so the browser needs `text` to pick the right ones.
 * A font that fails to load does not stop the picture: the next font in the list is used.
 */
export const loadPosterFonts = async (text: string): Promise<void> => {
	await Promise.allSettled([
		document.fonts.load(`400 100px ${TITLE_FONT}`, LATIN),
		...[500, 600, 700].map((weight) =>
			document.fonts.load(`${weight} 30px ${POSTER_FONT}`, LATIN + text)
		)
	]);
};
