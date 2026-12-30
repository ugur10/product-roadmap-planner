import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const prefix = '/product-roadmap-planner/';
const root = resolve('build');
const serve = createServer(async (req, res) => {
	try {
		let url = new URL(req.url, 'http://localhost').pathname;
		if (!url.startsWith(prefix)) throw Error();
		if (url.endsWith('/')) url += 'index.html';
		const path = resolve(root, url.slice(prefix.length));
		if (!path.startsWith(root + '/')) throw Error();
		const body = await readFile(path);
		const mime = {
			'.html': 'text/html',
			'.css': 'text/css',
			'.js': 'text/javascript',
			'.svg': 'image/svg+xml',
			'.woff2': 'font/woff2'
		};
		res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
		res.end(body);
	} catch {
		res.writeHead(404);
		res.end();
	}
});
await new Promise((done) => serve.listen(0, '127.0.0.1', done));
const url = 'http://127.0.0.1:' + serve.address().port + prefix;
const browser = await chromium.launch({
	...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' })
});
const key = 'product-roadmap-planner:v1';
const errors = [];
const by = (scope, name) => scope.getByRole('button', { name, exact: true });
const checkWidth = async (page) =>
	assert.ok(
		await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
		'Horizontal overflow on ' + (await page.title()) + ' ' + page.viewportSize().width
	);
async function openPage(width) {
	const context = await browser.newContext({
		viewport: { width, height: width < 700 ? 844 : 960 },
		timezoneId: 'Europe/Istanbul'
	});
	context.setDefaultTimeout(7000);
	const page = await context.newPage();
	page.on('pageerror', (err) => {
		console.log(err.message);
		errors.push(err.message);
	});
	await page.goto(url);
	await by(page, 'Edit plan settings').waitFor();
	return page;
}
try {
	await mkdir('docs', { recursive: true });
	// A renamed prerequisite is one change. Two prerequisites can share a title.
	const comparison = await openPage(1230);
	await comparison.evaluate((k) => {
		const stored = JSON.parse(localStorage.getItem(k));
		stored.features = stored.features.slice(0, 3);
		const [a, b, c] = stored.features;
		a.title = b.title = 'Duplicate';
		c.title = 'Client';
		c.depends = a.id;
		localStorage.setItem(k, JSON.stringify(stored));
	}, key);
	await comparison.reload();
	const action = (name) => by(comparison, name).click();
	await action('Capture baseline');
	await action('Edit plan settings');
	await comparison.getByLabel('Add team').fill('Field');
	await action('Save settings');
	const teamChange = comparison.locator('.pair-change').filter({ hasText: 'Field capacity' });
	assert.equal(await teamChange.count(), 1);
	assert.equal(await teamChange.locator('s').innerText(), '—');
	await action('Roadmap');
	await action('Edit Client');
	await comparison.getByLabel('Depends on').selectOption({ index: 2 });
	await action('Save changes');
	await action('Compare');
	const link = comparison.locator('.pair-change').filter({ hasText: 'Dependency' });
	assert.equal(await link.count(), 1);
	assert.notEqual(await link.locator('s').innerText(), await link.locator('strong').innerText());
	await action('Replace baseline');
	await action('Roadmap');
	await by(comparison, 'Edit Duplicate').last().click();
	await comparison.getByLabel('Title', { exact: true }).fill('Renamed');
	await action('Save changes');
	await action('Compare');
	assert.equal(await link.count(), 0);
	assert.equal(await comparison.locator('.compare-row').count(), 1);
	await comparison.context().close();

	const fractional = await openPage(340);
	await fractional.emulateMedia({ reducedMotion: 'reduce' });
	await fractional.evaluate((k) => {
		const plan = JSON.parse(localStorage.getItem(k));
		plan.features = plan.features.slice(0, 2).map((f, i) => ({
			...f,
			assignee: i ? 'Anne' : 'Alex',
			estimatedHours: i ? 0.25 : 1,
			status: 'planning'
		}));
		localStorage.setItem(k, JSON.stringify(plan));
	}, key);
	await fractional.reload();
	await by(fractional, 'Progress').click();
	const widths = await fractional
		.locator('.stack button')
		.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
	assert.equal(widths.length, 2);
	assert.ok(
		Math.abs(widths[1] * 4 - widths[0]) < 0.1,
		'15 minutes should occupy one quarter the width of one hour'
	);
	// A fractional-hour feature that exactly fits must not trigger an overage.
	await fractional.setViewportSize({ width: 1360, height: 960 });
	await fractional.evaluate((k) => {
		const plan = JSON.parse(localStorage.getItem(k));
		plan.capacity = 3.3;
		plan.features[0].estimatedHours = 1.1;
		plan.features[1].estimatedHours = 2.2;
		delete plan.features[1].dueDate;
		localStorage.setItem(k, JSON.stringify(plan));
	}, key);
	await fractional.reload();
	const decimalCard = fractional.locator('[data-quarter="0"] .ticket').first();
	const decimalMeter = fractional.locator('section.current .load output').first();
	await decimalCard.dispatchEvent('dragstart', {
		dataTransfer: await fractional.evaluateHandle(() => new DataTransfer())
	});
	await decimalMeter.dispatchEvent('dragover');
	assert.equal(await fractional.locator('.capacity-preview').innerText(), '0h free after move');
	assert.equal(await decimalMeter.textContent(), '3.3 / 3.3h');
	await decimalMeter.dispatchEvent('drop');
	await fractional.reload();
	assert.equal(await decimalMeter.textContent(), '3.3 / 3.3h');
	assert.equal(await fractional.locator('.suggestion, .load.excess').count(), 0);
	await by(fractional, 'Progress').click();
	assert.match(await fractional.locator('.cell').first().innerText(), /0h free/);
	assert.equal(await fractional.locator('.cell.hot').count(), 0);
	await fractional.context().close();
	for (const width of [1360, 390, 340, 800]) {
		console.log('Checking board at', width);
		const page = await openPage(width);
		const button = (name) => by(page, name);
		const d = page.locator('dialog[open]');
		const plan = async () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
		assert.equal(await page.locator('.ticket').count(), 10);
		await checkWidth(page);
		if (width < 900) assert.ok((await page.locator('nav').boundingBox()).height < 200);
		if (width === 1360 || width === 390)
			await page.screenshot({
				path: width === 1360 ? 'docs/roadmap.png' : 'docs/mobile.png',
				fullPage: true,
				animations: 'disabled'
			});
		assert.match(await page.locator('.excess .balance').innerText(), /8h over/);
		await button('Capture baseline').click();
		await button('Roadmap').click();
		await page.locator('.suggestion button').click();
		assert.equal(await page.locator('.excess').count(), 0);
		await button('Compare').click();
		assert.equal(await page.locator('.compare-row').count(), 1);
		assert.match(await page.locator('.compare-row').innerText(), /Backlog/);
		await checkWidth(page);
		await button('Return to board').click();
		await page.locator('.mast .undo').click();
		assert.equal(await page.locator('.excess').count(), 1);
		if (width === 1360) {
			console.log('Moving a backlog feature and editing the matrix');
			assert.ok(
				await page.locator('section.current [data-load]').count(),
				'live capacity on drop targets'
			);
			const caption = button('Edit Export captions');
			await caption.press('Shift+ArrowRight');
			assert.equal(await page.locator('section.current .ticket:focus').count(), 1);
			await caption.press('Shift+ArrowLeft');
			assert.equal(await page.locator('[data-quarter="0"] .ticket:focus').count(), 1);
			const meter = page.locator('section.current output').first();
			await caption.dispatchEvent('dragstart', {
				dataTransfer: await page.evaluateHandle(() => new DataTransfer())
			});
			await meter.dispatchEvent('dragover');
			assert.match(await meter.textContent(), /^60 /);
			assert.equal(await page.locator('.capacity-preview').innerText(), '20h free after move');
			const full = page.locator('.load.excess output').first();
			await full.dispatchEvent('dragover');
			assert.equal(await page.locator('.capacity-preview').innerText(), '16h over after move');
			await caption.dispatchEvent('dragend');
			assert.equal(await page.locator('.capacity-preview').count(), 0);
			assert.match(await meter.textContent(), /^52 /);
			await button('Edit Export captions').dragTo(page.locator('section.current .columnhead'));
			assert.ok((await plan()).features.find((f) => f.title === 'Export captions').dueDate);
			await page.locator('.mast .undo').click();
		}
		await button('Priorities').click();
		await page.getByText('Ranked by score', { exact: true }).waitFor();
		await checkWidth(page);
		if (width === 1360) {
			await page
				.locator('.ranking .rank')
				.filter({ hasText: 'Export captions' })
				.dragTo(page.locator('[data-impact="2"][data-effort="3"]'));
			assert.deepEqual((await plan()).features.find((f) => f.title === 'Export captions').matrix, {
				impact: 2,
				effort: 3
			});
		}
		await button('Progress').click();
		assert.equal(await page.locator('.workmix [data-hours]').count(), 10);
		assert.equal(await page.locator('.cell.hot').count(), 1);
		if (width === 1360)
			await page.screenshot({ path: 'docs/workload.png', fullPage: true, animations: 'disabled' });
		await page.locator('.workmix button').first().press('Enter');
		await by(d, 'Save changes').waitFor();
		await page.keyboard.press('Escape');
		await page.getByText('Open work by owner', { exact: true }).waitFor();
		await checkWidth(page);
		await button('List').click();
		await page.getByLabel('Status for Transcript search').selectOption('completed');
		await checkWidth(page);
		assert.equal(
			(await plan()).features.find((f) => f.title === 'Transcript search').status,
			'completed'
		);
		await button('Roadmap').click();
		console.log('Checking blank plan, overdue work and undo');
		await button('Start blank').click();
		await by(d, 'Start blank').click();
		await page.locator('.new-feature').click();
		await d.getByLabel('Title', { exact: true }).fill('Offline notes');
		await d.getByLabel('Hours', { exact: true }).fill('12');
		await d.getByLabel('Due date', { exact: true }).fill('2023-12-01');
		await checkWidth(page);
		await by(d, 'Add feature').click();
		await button('Edit Offline notes').click();
		await d.getByLabel('Title', { exact: true }).fill('Field recording');
		await by(d, 'Save changes').click();
		await page.reload();
		await button('List').click();
		await button('Field recording').click();
		await by(d, 'Delete').click();
		await by(d, 'Delete feature').click();
		assert.equal((await plan()).features.length, 0);
		await page.locator('.mast .undo').click();
		assert.equal((await plan()).features.length, 1);
		if (width === 1360) {
			console.log('Testing downloaded backups, CSV and invalid imports');
			await button('File').click();
			const download = async (label) => {
				const event = page.waitForEvent('download');
				await by(d, label).click();
				return readFile(await (await event).path(), 'utf8');
			};
			const backup = await download('Download backup (.json)');
			assert.deepEqual(JSON.parse(backup), await plan());
			assert.match(await download('Export all features (.csv)'), /Field recording/);
			const upload = async (contents) =>
				d.locator('input[type=file]').setInputFiles({
					name: 'plan.json',
					mimeType: 'application/json',
					buffer: Buffer.from(contents)
				});
			await upload('{"features":4}');
			await d.getByRole('alert').waitFor();
			assert.deepEqual(JSON.parse(backup), await plan());
			const restored = JSON.parse(backup);
			restored.name = 'Restored';
			await upload(JSON.stringify(restored));
			await by(d, 'Replace plan').click();
			assert.equal((await plan()).name, 'Restored');
			console.log('Testing cross-tab protection and old roadmap migration');
			const second = await page.context().newPage();
			await second.goto(url);
			await by(second, 'Edit plan settings').click();
			await second.getByLabel('Plan name').fill('Newer version');
			await by(second, 'Save settings').click();
			await page.getByRole('alert').filter({ hasText: 'another tab' }).waitFor();
			await page.locator('.mast .undo').click();
			assert.equal((await plan()).name, 'Newer version');
			await second.close();
			await page.evaluate(
				({ key, features }) => {
					localStorage.removeItem(key);
					localStorage.setItem('roadmap-features', JSON.stringify(features));
				},
				{ key, features: restored.features }
			);
			await page.reload();
			await button('List').click();
			await button('Field recording').waitFor();
			await page.evaluate((k) => localStorage.setItem(k, 'not JSON'), key);
			await page.reload();
			await page.getByRole('alert').waitFor();
			assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), 'not JSON');
		}
		await page.context().close();
	}
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
	serve.close();
}
