import { describe, it, expect } from 'vitest';
import { dayText, monthText, weekdayText } from './date-text';

describe('date text', () => {
	it('writes the month', () => {
		expect(monthText('en', 2026, 0)).toBe('January 2026');
		expect(monthText('ja', 2026, 0)).toBe('2026年1月');
	});

	it('writes the day, with the weekday only when asked', () => {
		expect(dayText('en', 2026, 0, 16)).toBe('January 16');
		expect(dayText('en', 2026, 0, 16, 'long')).toBe('Friday, January 16');
		expect(dayText('ja', 2026, 0, 16)).toBe('1月16日');
	});

	it('starts the week at 0 for Sunday', () => {
		expect(weekdayText('en', 0)).toBe('Sunday');
		expect(weekdayText('ja', 6)).toBe('土曜日');
	});
});
