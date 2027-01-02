import type { Page } from '@playwright/test';
import { test, expect, toast } from './fixtures';

/** A select, a time picker or a date picker. Its name has the label and then the picked value. */
const picker = (page: Page, label: string) => {
	const name = new RegExp(`^${label}, `);
	return page.getByRole('combobox', { name }).or(page.getByRole('button', { name }));
};

const pick = async (page: Page, label: string, option: string) => {
	await picker(page, label).click();
	await page.getByRole('option', { name: option, exact: true }).click();
};

const calendar = (page: Page) => page.locator('[data-slot="popover-content"]');

const pickDate = async (page: Page, label: string, day: string, { nextMonth = false } = {}) => {
	await picker(page, label).click();
	if (nextMonth) await calendar(page).getByRole('button', { name: 'Next' }).click();
	await calendar(page).getByRole('button', { name: day }).click();
	await page.keyboard.press('Escape');
	await expect(calendar(page)).toBeHidden();
};

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date(2026, 0, 15));
	await page.goto('/taproom');
});

test('has no link to the page, only people with the URL find it', async ({ page }) => {
	for (const path of ['/taproom', '/']) {
		await page.goto(path);
		await expect(page.getByRole('link', { name: 'Ship It' })).toBeVisible();
		await expect(page.getByRole('link', { name: /taproom/i })).toHaveCount(0);
	}
});

test('shows how to use the page', async ({ page }) => {
	await page.getByRole('button', { name: 'Help' }).hover();
	await expect(page.getByText('Set your usual week (one-time setup)')).toBeVisible();
});

test('sets the hours of the usual week', async ({ page }) => {
	await pick(page, 'Friday opens', '16:30');
	await expect(page.getByRole('button', { name: 'Edit January 16, 16:30–23' })).toBeVisible();
});

test('changes the hours of one day and keeps them after a reload', async ({ page }) => {
	await expect(page.getByText('Click a day to change its hours')).toBeVisible();
	await page.getByRole('button', { name: 'Edit January 16, 15–23' }).click();
	await expect(page.getByText('Click a day to change its hours')).toBeHidden();
	await page.getByRole('radio', { name: 'Different hours' }).click();
	await pick(page, 'Opens', '12:00');
	await pick(page, 'Closes', '00:00');
	await expect(page.getByRole('button', { name: 'Edit January 16, 12–24' })).toBeVisible();

	await page.reload();
	await expect(page.getByRole('button', { name: 'Edit January 16, 12–24' })).toBeVisible();
});

test('adds an event with the keyboard and keeps it after a reload', async ({ page }) => {
	await page.getByRole('button', { name: 'Edit January 17, 12–23' }).focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Add event' }).press('Enter');
	await expect(page.getByLabel('Event name')).toBeFocused();
	await page.keyboard.type('生演奏 Live');
	await pick(page, 'Starts \\(optional\\)', '19:00');
	await expect(
		page.getByRole('button', { name: 'Edit January 17, 12–23, 生演奏 Live' })
	).toBeVisible();

	await page.reload();
	await page.getByRole('button', { name: 'Edit January 17, 12–23, 生演奏 Live' }).click();
	await expect(picker(page, 'Starts \\(optional\\)')).toHaveText('19:00');
	await pick(page, 'Starts \\(optional\\)', 'No time');
	await expect(picker(page, 'Starts \\(optional\\)')).toHaveText('No time');
	await page.getByRole('button', { name: 'Remove event' }).click();
	await expect(
		page.getByRole('button', { name: 'Edit January 17, 12–23', exact: true })
	).toBeVisible();
});

test('shows an event that has only an end time', async ({ page }) => {
	await page.getByRole('button', { name: 'Edit January 17' }).click();
	await page.getByRole('button', { name: 'Add event' }).click();
	await expect(picker(page, 'Starts \\(optional\\)')).toHaveText('No time');
	await pick(page, 'Ends \\(optional\\)', '21:00');
	await expect(picker(page, 'Ends \\(optional\\)')).toHaveText('21:00');
});

test('adds an event of two days, and opens it from its second day', async ({ page }) => {
	await page.getByRole('button', { name: 'Edit January 31' }).click();
	await page.getByRole('button', { name: 'Add event' }).click();
	await page.getByLabel('Event name').fill('Festival');
	await pickDate(page, 'Last day \\(optional\\)', 'February 1, 2026', { nextMonth: true });

	await page.reload();
	await page.getByRole('button', { name: 'Next month' }).click();
	await page.getByRole('button', { name: 'Edit February 1, 12–20, Festival' }).click();
	await page.getByRole('button', { name: 'Edit “Festival”' }).click();
	await expect(page.getByRole('heading', { name: 'Saturday, January 31' })).toBeVisible();
	await expect(page.getByLabel('Event name')).toHaveValue('Festival');
});

test('closes a range across two months and keeps it after a reload', async ({ page }) => {
	await pickDate(page, 'First day', 'January 30, 2026');
	await expect(picker(page, 'Last day')).toHaveText('Jan 30, 2026');
	await pickDate(page, 'Last day', 'February 1, 2026', { nextMonth: true });
	await page.getByRole('button', { name: 'Close these days' }).click();
	await expect(page.getByText('Closed 3 day(s).')).toBeVisible();

	await page.reload();
	for (const day of ['January 30', 'January 31']) {
		await expect(page.getByRole('button', { name: `Edit ${day}, Closed` })).toBeVisible();
	}
	await page.getByRole('button', { name: 'Next month' }).click();
	await expect(page.getByRole('button', { name: 'Edit February 1, Closed' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Edit February 7, 12–23' })).toBeVisible();
});

test('closes one day, also when the user clicks the filled last day again', async ({ page }) => {
	await pickDate(page, 'First day', 'January 30, 2026');
	await pickDate(page, 'Last day', 'January 30, 2026');
	await expect(picker(page, 'Last day')).toHaveText('Jan 30, 2026');
	await page.getByRole('button', { name: 'Close these days' }).click();
	await expect(page.getByText('Closed 1 day(s).')).toBeVisible();
});

test('does not lose an event that was added in another tab', async ({ page, context }) => {
	const other = await context.newPage();
	await other.goto('/taproom');
	await other.getByRole('button', { name: 'Edit January 17' }).click();
	await other.getByRole('button', { name: 'Add event' }).click();
	await other.getByLabel('Event name').fill('Live music');

	await page.getByRole('button', { name: 'Next month' }).click();
	await page.getByRole('button', { name: 'Previous month' }).click();
	await page.reload();
	await expect(
		page.getByRole('button', { name: 'Edit January 17, 12–23, Live music' })
	).toBeVisible();
});

test('has no day buttons of the old month while the new picture loads', async ({ page }) => {
	await page.getByRole('button', { name: 'Next month' }).click();
	await page.getByRole('button', { name: 'Edit February 3' }).click();
	await page.getByRole('button', { name: 'Add event' }).click();
	await page.getByLabel('Event name').fill('Beer');
	await page.getByRole('button', { name: 'Previous month' }).click();
	await expect(page.getByRole('button', { name: /^Edit January/ })).toHaveCount(31);
	await page.evaluate(() => {
		const saved = JSON.parse(localStorage.getItem('roka_taproom')!);
		saved.days['2026-02-03'].events[0].title = '麦酒祭';
		localStorage.setItem('roka_taproom', JSON.stringify(saved));
	});

	let sendFonts = () => {};
	const waiting = new Promise<void>((resolve) => (sendFonts = resolve));
	await page.route(/noto-sans-jp/, async (route) => {
		await waiting;
		await route.continue();
	});
	await page.reload();
	await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(31);
	await page.getByRole('button', { name: 'Next month' }).click();
	await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(0);
	sendFonts();
	await expect(page.getByRole('button', { name: /^Edit February/ })).toHaveCount(28);
});

test('clears the month only after a confirmation', async ({ page }) => {
	await page.getByRole('button', { name: 'Edit January 16' }).click();
	await page.getByRole('radio', { name: 'Taproom closed' }).click();
	await expect(page.getByRole('button', { name: 'Edit January 16, Closed' })).toBeVisible();

	await page.getByRole('button', { name: 'Clear this month' }).click();
	await page.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('button', { name: 'Edit January 16, Closed' })).toBeVisible();

	await page.getByRole('button', { name: 'Clear this month' }).click();
	await page.getByRole('button', { name: 'Clear month' }).click();
	await expect(page.getByRole('button', { name: 'Edit January 16, 15–23' })).toBeVisible();
});

test('keeps the week start after a reload', async ({ page }) => {
	await pick(page, 'Week starts on', 'Sunday');
	await page.reload();
	await expect(picker(page, 'Week starts on')).toHaveText('Sunday');
});

test('keeps the logo after a reload, and removes it', async ({ page }) => {
	await page.getByLabel('Logo file').setInputFiles({
		name: 'logo.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>')
	});
	await expect(page.getByRole('button', { name: 'Change logo' })).toBeVisible();
	await page.reload();
	await page.getByRole('button', { name: 'Remove logo' }).click();
	await expect(page.getByRole('button', { name: 'Choose logo' })).toBeVisible();
});

for (const { format, label, height } of [
	{ format: 'post', label: 'Post, 1080 × 1350', height: 1350 },
	{ format: 'story', label: 'Story, 1080 × 1920', height: 1920 }
]) {
	test(`downloads the ${format} as a PNG`, async ({ page }) => {
		await pick(page, 'Picture size', label);
		const downloadPromise = page.waitForEvent('download');
		await page.getByRole('button', { name: 'Save picture' }).click();
		const download = await downloadPromise;

		expect(download.suggestedFilename()).toBe(`taproom-hours-2026-01-${format}.png`);
		const png = Buffer.concat(await (await download.createReadStream()).toArray());
		// The PNG header has the width at byte 16 and the height at byte 20.
		expect(png.subarray(1, 4).toString()).toBe('PNG');
		expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, height]);
		await expect(toast(page, 'Saved taproom-hours-2026-01')).toBeVisible();
	});
}

test.describe('on a phone', () => {
	test.use({ viewport: { width: 375, height: 667 } });

	test('has no sideways scroll', async ({ page }) => {
		await expect(page.getByRole('link', { name: 'Ship It' })).toBeInViewport({ ratio: 1 });
		const sideways = await page.evaluate(() =>
			[document.documentElement, ...document.querySelectorAll('[data-phone-layout]')].map(
				(el) => el.scrollWidth - el.clientWidth
			)
		);
		expect(Math.max(...sideways)).toBe(0);
	});

	test('has the picture above the editor', async ({ page }) => {
		const picture = await page.locator('canvas').boundingBox();
		const editor = await page.getByRole('heading', { name: 'Usual week' }).boundingBox();
		expect(picture!.y + picture!.height).toBeLessThanOrEqual(editor!.y);
	});
});
