import { test, expect, toast } from './fixtures';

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

test('changes the hours of one day and keeps them after a reload', async ({ page }) => {
	await expect(page.getByText('Click a day to change its hours')).toBeVisible();
	await page.getByRole('button', { name: 'Edit January 16, 15–23' }).click();
	await expect(page.getByText('Click a day to change its hours')).toBeHidden();
	await page.getByRole('radio', { name: 'Different hours' }).click();
	await page.getByLabel('Opens', { exact: true }).fill('12:00');
	await page.getByLabel('Closes', { exact: true }).fill('00:00');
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
	await page.getByLabel('Starts', { exact: true }).fill('19:00');
	await expect(
		page.getByRole('button', { name: 'Edit January 17, 12–23, 生演奏 Live' })
	).toBeVisible();

	await page.reload();
	await page.getByRole('button', { name: 'Edit January 17, 12–23, 生演奏 Live' }).click();
	await expect(page.getByLabel('Starts', { exact: true })).toHaveValue('19:00');
	await page.getByRole('button', { name: 'Remove event' }).click();
	await expect(
		page.getByRole('button', { name: 'Edit January 17, 12–23', exact: true })
	).toBeVisible();
});

test('closes a range across two months and keeps it after a reload', async ({ page }) => {
	await page.getByLabel('First day').fill('2026-01-30');
	await page.getByLabel('Last day').fill('2026-02-01');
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

test('keeps the clock and the week start after a reload', async ({ page }) => {
	await page.getByLabel('Clock').selectOption('12');
	await page.getByLabel('Week starts on').selectOption('Sunday');
	await page.reload();
	await expect(page.getByRole('button', { name: 'Edit January 16, 3–11pm' })).toBeVisible();
	await expect(page.getByLabel('Week starts on').locator('option:checked')).toHaveText('Sunday');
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

for (const { format, height } of [
	{ format: 'post', height: 1350 },
	{ format: 'story', height: 1920 }
]) {
	test(`downloads the ${format} as a PNG`, async ({ page }) => {
		await page.getByLabel('Picture size').selectOption(format);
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
