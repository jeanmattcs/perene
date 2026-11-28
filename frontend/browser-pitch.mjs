import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
try {
 const page=await browser.newPage();
 await page.goto((process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080')+'/?view=pitch');
 await page.getByRole('heading',{name:'Cartório digital Perene'}).waitFor();
 assert.equal(await page.locator('a[href*="view=pitch"]').count(),0);
 console.log('PASS retired pitch URL opens service home');
} finally {await browser.close()}
