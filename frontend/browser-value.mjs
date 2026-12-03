import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const dir = process.env.PERENE_JOURNEY_OUTPUT ?? resolve('../local-data/value-audit');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
let count = 0;
try {
  for (const [tag, button, wait, test] of [
    [
      '78-prevencao',
      'Consultar revisão preventiva',
      'Revisão preventiva',
      async (p) => {
        await p.locator('#preflight .preflight-summary').waitFor();
        assert.match(await p.locator('#preflight .preflight-summary').innerText(), /4 ponto/);
        assert.ok(
          await p.getByText(/Lia Duarte: poderá precisar de representação validada/).isVisible(),
        );
        assert.ok(
          await p
            .getByText(/Theo Duarte: as regras fictícias restringem o recebimento/)
            .isVisible(),
        );
        assert.ok(await p.locator('#registry-result .value-allocations').isVisible());
      },
    ],
    [
      '79-contestacao',
      'Consultar bloqueio',
      'Caso bloqueado por contestação.',
      async (p) => {
        assert.equal(
          await p.getByRole('button', { name: 'Avançar até próximo prazo', exact: true }).count(),
          0,
        );
        assert.ok(
          await p
            .getByRole('button', { name: 'Resolver com prova fictícia', exact: true })
            .isEnabled(),
        );
        assert.match(
          await p.locator('.settlement').innerText(),
          /Nenhuma saída pendente pode ser executada/,
        );
      },
    ],
    [
      '80-supervisao',
      'Consultar cotação supervisionada',
      'O patrimônio continua pertencendo a Lia Duarte.',
      async (p) => {
        assert.ok(await p.locator('.value-protection').isVisible());
        assert.match(await p.locator('.settlement').innerText(), /180\.500,00/);
        assert.ok(
          await p
            .getByRole('button', { name: 'Confirmar recebimento simulado', exact: true })
            .isDisabled(),
        );
        assert.match(
          await p.locator('.value-protection').innerText(),
          /não recebe o valor em conta pessoal/,
        );
      },
    ],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + '/?view=experiences');
    await p.getByRole('button', { name: button, exact: true }).click();
    await p.getByRole('button', { name: 'Criar cenário fictício', exact: true }).click();
    await p.getByText(wait, { exact: false }).first().waitFor({ timeout: 30000 });
    await test(p);
    assert.equal(errors.length, 0);
    await p.screenshot({ path: dir + '/' + tag + '.png', fullPage: true });
    await p.setViewportSize({ width: 390, height: 900 });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: dir + '/' + tag + '-mobile.png', fullPage: true });
    console.log('PASS ' + tag);
    count++;
    await ctx.close();
  }
  console.log('VALUE PROTECTIONS ' + count + '/' + count);
} finally {
  await browser.close();
}
