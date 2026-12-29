import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ ...process.env.CHROME ? {executablePath:process.env.CHROME} : {channel:'chrome'} });
try {
	const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 840 } });
	const errors = [];
	page.on('pageerror', (err) => {
		console.error(err);
		errors.push(err.message);
	});
	page.on('request', (req) => {
		if (/^https?:/.test(req.url())) errors.push(req.url());
	});
	page.setDefaultTimeout(6000);
	await page.goto(pathToFileURL(process.argv[2]).href);
	const by = (name) => page.getByRole('button', { name, exact: true });
	await by('Edit Transcript search').click();
	await page.getByLabel('Title', { exact: true }).fill('Download transcript');
	await by('Save changes').click();
	await by('Priorities').click();
	await page.getByText('Ranked by score', { exact: true }).waitFor();
	await page.reload();
	await by('List').click();
	await by('Download transcript').waitFor();
	await by('File').click();
	const event = page.waitForEvent('download');
	await by('Download backup (.json)').click();
	assert.ok((await event).suggestedFilename().endsWith('.json'));
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
