import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const browser = await chromium.launch({ headless: true, executablePath: process.env.PERENE_CHROMIUM });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const rejection = { status: 429, contentType: 'application/json', headers: {'Retry-After':'2'}, body: JSON.stringify({code:'RATE_LIMITED', message:'Limite temporario'}) };
  let sessionAttempts = 0;
  await page.route('**/api/v1/demo/sessions', async route => {
    sessionAttempts++;
    if (sessionAttempts === 1) await route.fulfill(rejection);
    else await route.continue();
  });
  let reviewAttempts = 0;
  await page.route('**/api/v1/evidence/*/review', async route => {
    reviewAttempts++;
    if (reviewAttempts === 1) await route.fulfill(rejection);
    else await route.continue();
  });
  await page.goto(base+'/?view=demo');
  const start = page.getByRole('button', {name:/Preparar fam.lia Almeida/});
  await start.click();
  await page.getByText(/Nova tentativa dispon.vel em/).waitFor();
  assert.equal(await page.getByRole('button',{name:'Voltar às histórias'}).isDisabled(),true);
  assert.equal(sessionAttempts,1);
  await page.getByRole('button',{name:'Voltar às histórias'}).click({timeout:10000});
  await start.click({timeout:10000});
  await page.getByText(/Continuando automaticamente em/).waitFor();
  await page.getByRole('link',{name:/Abrir cen.rio preparado/}).waitFor({timeout:30000});
  assert.equal(sessionAttempts,2);
  assert.ok(reviewAttempts>1);
  assert.deepEqual(errors,[]);
  await page.getByRole('link',{name:/Abrir cen.rio preparado/}).click();
  await page.getByRole('button',{name:/Autorizar esta cota..o/}).first().waitFor();
  assert.equal(await page.getByRole('button',{name:/Autorizar esta cota..o/}).count(),2);
  console.log('PASS injected 429: cooldown at creation, automatic retry at review, same workspace, two quotes awaiting authorization');
  await context.close();
} finally { await browser.close(); }
