// Dates for the editor, in the app's language. The picture has its own English words.

export const monthText = (locale: string, year: number, month: number): string =>
	new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(
		new Date(year, month, 1)
	);

export const dayText = (
	locale: string,
	year: number,
	month: number,
	day: number,
	weekday?: 'long'
): string =>
	new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday }).format(
		new Date(year, month, day)
	);

/** `weekday` is 0 for Sunday, as in `Date.getDay()`. */
export const weekdayText = (locale: string, weekday: number): string =>
	// January 4, 2026 is a Sunday.
	new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2026, 0, 4 + weekday));
