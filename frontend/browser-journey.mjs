import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditPage } from './accessibility-checks.mjs';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const dir = process.env.PERENE_JOURNEY_OUTPUT ?? resolve('../local-data/journey-audit');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
const checks = [],
  audits = [],
  errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
const link = (name) => page.getByRole('link', { name, exact: true });
const button = (name) => page.getByRole('button', { name, exact: true });
const check = (name, condition) => {
  assert.ok(condition, name);
  checks.push(name);
  console.log('PASS ' + name);
};
const session = async () => {
  const r = await context.request.get(base + '/api/v1/demo/context');
  return r.ok() ? await r.json() : null;
};
const scan = async (tag, width = 1440) => {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(150);
  const result = await auditPage(page);
  audits.push({ tag, width, ...result });
  console.log('AUDIT ' + JSON.stringify({ tag, width, ...result }));
  await page.screenshot({ path: dir + '/' + tag + '.png', fullPage: true });
};
try {
  await page.goto(base + '/');
  await page.getByRole('heading', { name: /Sua vontade preservada/ }).waitFor();
  check('home sem criar sessão', (await session()) === null);
  await page.keyboard.press('Tab');
  check(
    'primeiro foco: pular conteúdo',
    (await page.locator(':focus').innerText()) === 'Pular para o conteúdo',
  );
  await page.keyboard.press('Enter');
  check(
    'atalho leva ao conteúdo',
    (await page.locator(':focus').getAttribute('id')) === 'main-content',
  );
  await scan('46-home-final');
  await link('Utilizar livremente').click();
  await heading('Como podemos ajudar?');
  check('central reconhece visitante sem sessão', (await session()) === null);
  await scan('47-central-sem-sessao');
  check('central agrupa funcionalidades', (await page.locator('.simple-service').count()) === 3);
  await link('Experimentar uma proteção específica').click();
  await heading('Experimente cada proteção.');
  check(
    'catálogo permanece acessível',
    new URL(page.url()).searchParams.get('view') === 'experiences',
  );
  await scan('48-catalogo-por-intencao');
  await page.goto(base + '/?view=verify');
  await button('Conferir PDF registrado').click();
  await page.getByText('Documento íntegro', { exact: true }).first().waitFor();
  await button('Conferir cópia modificada').click();
  await page.getByText('Documento diferente do original', { exact: true }).first().waitFor();
  check('verificador público original e cópia modificada sem sessão', (await session()) === null);
  await scan('49-verificacao-final');
  await page.goto(base + '/?view=demo');
  await button('Explorar Almeida').click();
  await button('Registrar minha vontade').waitFor();
  await scan('50-registro-guiado');
  await button('Registrar minha vontade').click();
  await page.getByText('Sua vontade foi registrada com sucesso.', { exact: true }).waitFor();
  const before = await session();
  check('jornada registra vontade na família Almeida', before.scenario === 'A');
  await page.goto(base + '/?view=explore');
  await page.getByText('Família Almeida em andamento', { exact: true }).waitFor();
  await scan('51-central-com-sessao');
  await link('Continuar minha sessão').click();
  await button('Revisar planejamento').waitFor();
  check('retomada mantém instrução registrada', (await session()).positionId === before.positionId);
  await page.goto(base + '/?view=demo&mode=free');
  await link('Continuar sessão atual').waitFor();
  await page.getByText('Outras opções de demonstração', { exact: true }).click();
  await button('Explorar Duarte').click();
  await button('Iniciar nova família').waitFor();
  check('nova família exige confirmação', (await session()).positionId === before.positionId);
  check(
    'foco na confirmação',
    (await page.locator(':focus').getAttribute('aria-label')) === 'Confirmar troca de família',
  );
  await scan('52-confirmacao-troca');
  await button('Cancelar').click();
  check('cancelamento mantém sessão', (await session()).positionId === before.positionId);
  await page.goto(base + '/?view=succession&section=receiving');
  await page.getByText('Esta etapa precisa de uma sucessão aberta.', { exact: true }).waitFor();
  check(
    'atalho para recebimento explica requisito sem caso',
    (await link('Consultar experiências').count()) === 1,
  );
  await scan('53-recebimento-sem-caso');
  await button('Trocar personagem').click();
  const operator = before.actors.find((a) => a.role === 'OPERATOR');
  await page.locator('.process-role-switch select').selectOption(operator.id);
  await button('Confirmar personagem').click();
  await page.waitForFunction(() =>
    document.querySelector('.process-profile')?.innerText.includes('Operador'),
  );
  await page.goto(base + '/?view=registry');
  await page.getByText('O registro pertence ao titular.', { exact: true }).waitFor();
  check(
    'perfil operador não inicia outra família por engano',
    !(await page.locator('.scenarios').isVisible()),
  );
  check('perfil operador conserva sessão', (await session()).actorId === operator.id);
  await scan('54-registro-restrito');
  await link('Voltar ao processo').click();
  await page.locator('.process-profile').waitFor();
  await page.goto(base + '/?view=experiences#quote');
  await button('Analisar cotação').click();
  await button('Criar cenário fictício').click();
  await page
    .getByText(/Aguardando autorização financeira independente/)
    .waitFor({ timeout: 30000 });
  check(
    'cotação preparada não permite execução sem autorização',
    await button('Confirmar recebimento simulado').isDisabled(),
  );
  await scan('55-cotacao-final');
  const recipient = await session();
  await button('Escolher autorizador financeiro').click();
  check('atalho não troca perfil automaticamente', (await session()).actorId === recipient.actorId);
  const selected = await page.locator('.process-role-switch select').inputValue();
  check(
    'atalho seleciona autorizador correto',
    recipient.actors.find((a) => a.id === selected)?.role === 'FINANCIAL_AUTHORIZER',
  );
  await button('Confirmar personagem').click();
  await button('Autorizar esta cotação').waitFor();
  check(
    'autorizador entra diretamente no recebimento',
    new URL(page.url()).searchParams.get('section') === 'receiving',
  );
  await scan('56-autorizador-financeiro');
  await button('Autorizar esta cotação').click();
  await page.getByText('Autorização financeira registrada.', { exact: true }).first().waitFor();
  await button('Trocar personagem').click();
  await page.locator('.process-role-switch select').selectOption(recipient.actorId);
  await button('Confirmar personagem').click();
  await page.waitForFunction(() =>
    document.querySelector('.process-profile')?.innerText.includes('Clara Almeida'),
  );
  await page
    .getByRole('navigation', { name: 'Seções do processo' })
    .getByRole('button', { name: /^Recebimento/ })
    .click();
  await button('Confirmar recebimento simulado').waitFor();
  await button('Confirmar recebimento simulado').click();
  await page.getByText('Recebimento concluído', { exact: true }).first().waitFor();
  check('recebimento somente após autorização e confirmação explícitas', true);
  await scan('57-recebimento-concluido');
  for (const width of [720, 390, 320]) {
    for (const [route, tag] of [
      ['', 'home'],
      ['?view=explore', 'central'],
      ['?view=demo', 'jornada'],
      ['?view=experiences', 'catalogo'],
      ['?view=jurisdictions', 'jurisdicoes'],
      ['?view=verify', 'pdf'],
      ['?view=succession&section=receiving', 'recebimento'],
    ]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + '/' + route);
      await page.getByRole('main').waitFor();
      await page.waitForTimeout(400);
      const a = await auditPage(page);
      audits.push({ tag, width, ...a });
      console.log('AUDIT ' + JSON.stringify({ tag, width, ...a }));
    }
  }
  check('nenhum erro Javascript', errors.length === 0);
  check(
    'sem rolagem horizontal',
    audits.every((a) => !a.overflow),
  );
  console.log('JOURNEY COMPLETE ' + checks.length);
} finally {
  await writeFile(
    dir + '/journey-results.json',
    JSON.stringify({ checks, audits, errors }, null, 2),
  );
  await browser.close();
}
