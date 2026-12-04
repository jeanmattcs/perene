import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
try {
  const page = await browser.newPage();
  await page.goto((process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080') + '/?view=pitch');
  await page
    .getByRole('heading', { name: 'Sua vontade preservada. Sua família amparada.' })
    .waitFor();
  for (let i = 0; i < 7; i++)
    await page.getByRole('button', { name: 'Próximo', exact: true }).click();
  assert.equal(await page.locator('.pitch-slide:visible').count(), 1);
  assert.ok(await page.getByRole('button', { name: 'Próximo', exact: true }).isDisabled());
  console.log('PASS public presentation with eight slides');
} finally {
  await browser.close();
}
