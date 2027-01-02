// Example data for the tests.
import type { DayEntry, TaproomEvent } from './schedule';

export const event = (over: Partial<TaproomEvent> = {}): TaproomEvent => ({
	title: 'Live music night',
	short: '',
	time: '19:00',
	end: '',
	info: '',
	...over
});

export const day = (over: Partial<DayEntry> = {}): DayEntry => ({
	mode: 'usual',
	from: '15:00',
	to: '22:00',
	events: [],
	...over
});
