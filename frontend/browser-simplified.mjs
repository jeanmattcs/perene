import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const dir = process.env.PERENE_JOURNEY_OUTPUT ?? resolve('../local-data/simplified-audit');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
});
const p = await ctx.newPage(),
  errors = [],
  checks = [],
  measures = [];
p.on('pageerror', (e) => errors.push(e.message));
const btn = (name) => p.getByRole('button', { name, exact: true });
const link = (name) => p.getByRole('link', { name, exact: true });
const pass = (n, v) => {
  assert.ok(v, n);
  checks.push(n);
  console.log('PASS ' + n);
};
const go = async (route) => {
  await p.goto(base + '/' + route);
  await p.getByRole('main').waitFor();
};
const session = async () => {
  const r = await ctx.request.get(base + '/api/v1/demo/context');
  return r.ok() ? r.json() : null;
};
async function snap(tag, width = 1440) {
  await p.setViewportSize({ width, height: 900 });
  await p.waitForTimeout(200);
  await p.evaluate(() => scrollTo(0, 0));
  const m = await p.evaluate(() => {
    const visible = (e) =>
      !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const all = [
      ...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,summary'),
    ].filter(visible);
    return {
      controls: all.length,
      words: document.querySelector('main').innerText.trim().split(/\s+/).length,
      height: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollWidth > innerWidth,
      primary: [
        ...document.querySelectorAll(
          'main .primary,main .product-primary,main .financial-handoff button',
        ),
      ]
        .filter(visible)
        .map((e) => ({
          text: e.innerText.trim(),
          top: Math.round(e.getBoundingClientRect().top),
          bottom: Math.round(e.getBoundingClientRect().bottom),
        })),
    };
  });
  measures.push({ tag, width, ...m });
  console.log('MEASURE ' + JSON.stringify({ tag, width, ...m }));
  await p.screenshot({ path: dir + '/' + tag + '-' + width + '.png', fullPage: false });
}
try {
  await go('');
  await link('Experimentar o Perene →').waitFor();
  pass('home não cria sessão', (await session()) === null);
  pass('duas ações principais', (await p.locator('.simple-hero .product-actions a').count()) === 2);
  await snap('65-home-simples');
  await snap('65-home-simples', 390);
  await link('Utilizar livremente').click();
  await p.getByRole('heading', { name: 'Como podemos ajudar?' }).waitFor();
  pass('três serviços centrais', (await p.locator('.simple-service').count()) === 3);
  await snap('66-central-simples');
  await snap('66-central-simples', 390);
  await go('?view=demo');
  await btn('Explorar Almeida').waitFor();
  pass('Duarte fica em opções avançadas', !(await btn('Explorar Duarte').isVisible()));
  await snap('67-jornada-simples');
  await snap('67-jornada-simples', 390);
  await p.setViewportSize({ width: 1440, height: 900 });
  await btn('Explorar Almeida').click();
  await btn('Registrar minha vontade').waitFor();
  pass('registro sem indicadores redundantes', (await p.locator('.kpi-grid').count()) === 0);
  await snap('68-planejamento-simples');
  await snap('68-planejamento-simples', 390);
  await p.setViewportSize({ width: 1440, height: 900 });
  await btn('Registrar minha vontade').click();
  await p.getByRole('heading', { name: 'Sua vontade foi registrada com sucesso.' }).waitFor();
  pass(
    'resultado em vez do formulário',
    (await p.locator('#registry-result').isVisible()) &&
      (await btn('Atualizar minha vontade').count()) === 0,
  );
  await snap('69-resultado-registro');
  pass(
    'resultado mostra valores estimados e revisão preventiva',
    (await p.locator('#registry-result .value-allocations').isVisible()) &&
      (await p.locator('#registry-result #preflight').isVisible()),
  );
  pass(
    'escolhas registradas continuam consultáveis',
    await p
      .locator('#registry-result .value-allocations')
      .getByText('Clara Almeida:', { exact: false })
      .isVisible(),
  );
  await btn('Revisar planejamento').click();
  await btn('Atualizar minha vontade').waitFor();
  pass('edição de instruções permanece acessível', true);
  await p.reload();
  await link('Continuar para o processo sucessório').click();
  await btn('Continuar como assessor').waitFor();
  const before = await session();
  await snap('70-proxima-tarefa');
  await btn('Continuar como assessor').click();
  const chosen = await p.locator('.process-role-switch select').inputValue();
  pass(
    'assessor selecionado e troca não executada',
    before.actors.find((a) => a.id === chosen)?.role === 'ADVISOR' &&
      (await session()).actorId === before.actorId,
  );
  await btn('Confirmar personagem').click();
  await btn('Comunicar evento fictício').waitFor();
  pass(
    'troca confirmada abre tarefa de pessoas',
    new URL(p.url()).searchParams.get('section') === 'people',
  );
  await snap('71-assessor-tarefa');
  await btn('Comunicar evento fictício').click();
  await btn('Abrir tarefa').waitFor();
  await btn('Abrir tarefa').click();
  await btn('Enviar comprovante fictício').waitFor();
  await btn('Enviar comprovante fictício').click();
  await btn('Continuar como operador').waitFor();
  await btn('Continuar como operador').click();
  await btn('Confirmar personagem').click();
  await p
    .getByRole('heading', { name: /Documentos/ })
    .first()
    .waitFor();
  pass(
    'transição para revisão documental',
    new URL(p.url()).searchParams.get('section') === 'documents',
  );
  await snap('72-revisao-documental');
  await go('?view=experiences#quote');
  await btn('Analisar cotação').click();
  await btn('Criar cenário fictício').click();
  await p.getByText(/Aguardando autorização financeira independente/).waitFor({ timeout: 30000 });
  pass(
    'recebimento sem autorização permanece impedido',
    await btn('Confirmar recebimento simulado').isDisabled(),
  );
  pass('contestação disponível sob demanda', !(await btn('Abrir contestação').isVisible()));
  await snap('73-cotacao-simples');
  await snap('73-cotacao-simples', 390);
  await p.getByText('Contestar ou revisar a instrução', { exact: true }).click();
  pass('contestação continua acessível', await btn('Abrir contestação').isVisible());
  await p.getByText('Contestar ou revisar a instrução', { exact: true }).click();
  await p.setViewportSize({ width: 1440, height: 900 });
  const recipient = await session();
  await btn('Escolher autorizador financeiro').click();
  pass(
    'atalho financeiro não troca perfil sozinho',
    (await session()).actorId === recipient.actorId,
  );
  await btn('Confirmar personagem').click();
  await btn('Autorizar esta cotação').waitFor();
  await btn('Autorizar esta cotação').click();
  await p.getByText('Autorização financeira registrada.', { exact: true }).first().waitFor();
  await btn('Trocar personagem').click();
  await p.locator('.process-role-switch select').selectOption(recipient.actorId);
  await btn('Confirmar personagem').click();
  await p.waitForFunction(() =>
    document.querySelector('.process-profile')?.innerText.includes('Clara Almeida'),
  );
  await p
    .getByRole('navigation', { name: 'Seções do processo' })
    .getByRole('button', { name: /^Recebimento/ })
    .click();
  await btn('Confirmar recebimento simulado').click();
  await p.getByText('Recebimento concluído', { exact: true }).first().waitFor();
  pass('recebimento concluído só após autorização explícita', true);
  await snap('74-recebimento-simples');
  await p
    .getByRole('navigation', { name: 'Seções do processo' })
    .getByRole('button', { name: /^Histórico/ })
    .click();
  await p.locator('.value-outcome').waitFor();
  pass(
    'dossiê mostra recebimento real do perfil',
    await p
      .locator('.value-outcome')
      .innerText()
      .then((t) => t.includes('136.800,00') && t.includes('líquidos recebidos')),
  );
  await snap('77-resumo-dossie');
  await go('?view=verify');
  await btn('Conferir PDF registrado').click();
  await p.getByText('Documento íntegro', { exact: true }).first().waitFor();
  await btn('Conferir cópia modificada').click();
  await p.getByText('Documento diferente do original', { exact: true }).first().waitFor();
  pass('PDF original e alterado funcionam', true);
  await snap('75-pdf-simples', 390);
  await go('?view=demo&mode=free');
  await p.getByText('Outras opções de demonstração', { exact: true }).click();
  await btn('Explorar Duarte').click();
  await btn('Iniciar nova família').waitFor();
  await btn('Cancelar').click();
  pass(
    'cancelar nova família mantém sessão',
    (await session()).positionId === recipient.positionId,
  );
  await btn('Explorar Duarte').click();
  await btn('Iniciar nova família').click();
  await btn('Registrar minha vontade').waitFor();
  pass('Duarte continua disponível', (await session()).scenario === 'B');
  await snap('76-duarte-simples', 390);
  pass('nenhum erro Javascript', errors.length === 0);
  pass(
    'nenhuma rolagem horizontal',
    measures.every((m) => !m.overflow),
  );
  console.log('SIMPLIFIED JOURNEY ' + checks.length + '/' + checks.length);
} finally {
  await writeFile(
    dir + '/simplified-audit.json',
    JSON.stringify({ checks, measures, errors }, null, 2),
  );
  await browser.close();
}
