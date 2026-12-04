import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const dir = process.env.PERENE_JOURNEY_OUTPUT ?? resolve('../local-data/differentials');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
});
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let checks = 0;
const check = (name, condition) => {
  assert.ok(condition, name);
  checks++;
  console.log('PASS ' + name);
};
const req = async (path) => {
  const r = await ctx.request.get(base + '/api/v1' + path);
  assert.equal(r.status(), 200, path);
  return r.json();
};
const btn = (name) => p.getByRole('button', { name, exact: true });
const noOverflow = async () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const snap = async (name) => p.screenshot({ path: dir + '/' + name + '.png', fullPage: true });
try {
  await p.goto(base + '/');
  await p
    .getByRole('heading', {
      name: 'Diferentes países. Diferentes regras. A mesma responsabilidade.',
    })
    .waitFor();
  check(
    'home explica jurisdições',
    await p.getByRole('link', { name: 'Comparar regras entre países' }).isVisible(),
  );
  await snap('home-diferenciais');
  await p.getByRole('link', { name: 'Comparar regras entre países' }).click();
  await p.getByRole('heading', { name: 'Clara Almeida', exact: true }).waitFor({ timeout: 30000 });
  const original = await req('/demo/jurisdictions');
  check(
    'motor real: AST permite duas modalidades e 7 dias',
    original.examples[0].decision.outcome === 'ELIGIBLE' &&
      original.examples[0].decision.contestDays === 7 &&
      original.examples[0].decision.allowedActions.length === 2,
  );
  check(
    'motor real: MER menor exige representação e conta supervisionada',
    original.examples[1].decision.outcome === 'REVIEW_REQUIRED' &&
      original.examples[1].decision.requiredDestination === 'SUPERVISED' &&
      original.examples[1].decision.missingEvidence.includes('REPRESENTATION') &&
      original.examples[1].decision.missingEvidence.includes('SUPERVISED_ACCOUNT'),
  );
  check(
    'motor real: SOL impede recebimento',
    original.examples[2].decision.outcome === 'DENIED' &&
      original.examples[2].decision.allowedActions.length === 0,
  );
  check(
    'vigência original: prazo 15 e resgate permitido',
    original.before.contestDays === 15 &&
      original.before.allowedActions.includes('REDEMPTION') &&
      original.before.policyRefs.some((x) => x.startsWith('MER:v1:')),
  );
  await btn('Nova política · 2027').click();
  check(
    'vigência hipotética: prazo 30, só portabilidade e versão 2',
    original.after.contestDays === 30 &&
      original.after.allowedActions.join(',') === 'PORTABILITY' &&
      original.after.policyRefs.some((x) => x.startsWith('MER:v2:')),
  );
  check(
    'interface mostra necessidade de reavaliação',
    await p
      .getByText('Uma decisão pendente baseada na versão anterior precisa ser reavaliada.')
      .isVisible(),
  );
  check(
    'comparação não autoriza recebimento',
    original.authorizesSettlement === false && original.simulation === true,
  );
  check(
    'consulta pública não cria sessão',
    (await ctx.request.get(base + '/api/v1/demo/context')).status() === 401,
  );
  await snap('jurisdicoes');
  await p.setViewportSize({ width: 390, height: 900 });
  check('comparador sem overflow horizontal mobile', await noOverflow());
  await snap('jurisdicoes-mobile');
  await p.goto(base + '/?view=pitch');
  await p.getByRole('heading', { name: 'Sua vontade preservada. Sua família amparada.' }).waitFor();
  let n = 0;
  for (let i = 0; i < 8; i++) {
    await p.locator('.pitch-slide[data-active="true"]').waitFor();
    assert.equal(await p.locator('.pitch-slide:visible').count(), 1);
    assert.ok(await noOverflow());
    n++;
    if (i < 7) await btn('Próximo').click();
  }
  check(
    'oito slides navegáveis e sem overflow mobile',
    n === 8 && (await btn('Próximo').isDisabled()),
  );
  await p.emulateMedia({ media: 'print' });
  check('impressão revela os oito slides', (await p.locator('.pitch-slide:visible').count()) === 8);
  await p.emulateMedia({ media: 'screen' });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByRole('button', { name: '04 · Regras entre países' }).click();
  await snap('pitch-jurisdicoes');
  await p.goto(base + '/?view=demo');
  await btn('Explorar Almeida').waitFor();
  check(
    'Almeida e Duarte visíveis e com origem distinta',
    (await btn('Explorar Duarte').isVisible()) &&
      (await p.getByText(/Helena, de Aster/).isVisible()) &&
      (await p.getByText(/Rafael, de Meridian/).isVisible()),
  );
  await btn('Explorar Duarte').click();
  await btn('Registrar minha vontade').waitFor({ timeout: 30000 });
  const c = await req('/demo/context');
  const position = await req('/positions/' + c.positionId);
  check(
    'titular Duarte persistido em MER; estrutura AST',
    position.holderJurisdiction === 'MER' && position.structureJurisdiction === 'AST',
  );
  check(
    'beneficiários Duarte MER e SOL',
    position.people.some((x) => x.name === 'Lia Duarte' && x.jurisdiction === 'MER') &&
      position.people.some((x) => x.name === 'Theo Duarte' && x.jurisdiction === 'SOL'),
  );
  await p.goto(base + '/?view=experiences#contact');
  await btn('Consultar tentativa de contato').click();
  await btn('Criar cenário fictício').click();
  await p
    .getByText(/Contato principal: desatualizado/)
    .first()
    .waitFor({ timeout: 60000 });
  let v = await req('/succession');
  let who = await req('/demo/context');
  const miguel = who.actors.find((a) => a.name === 'Miguel Almeida');
  const claim = v.claims.find((x) => x.beneficiaryId === miguel.id);
  check(
    'contato principal frustrado registrado, sem entrega',
    v.dossier.contacts.some((t) => t.claimId === claim.id && t.outcome === 'STALE_CONTACT') &&
      !v.dossier.contacts.some((t) => t.claimId === claim.id && t.outcome === 'DELIVERED'),
  );
  await snap('contato-desatualizado');
  const row = p.locator('.history').filter({ has: btn('Continuar como Miguel Almeida') });
  await row.getByRole('button', { name: 'Enviar convite', exact: true }).click();
  await p
    .getByText('Caixa fictícia: convite entregue', { exact: true })
    .first()
    .waitFor({ timeout: 30000 });
  v = await req('/succession');
  check(
    'canal alternativo entregue e auditado',
    v.dossier.contacts.some((t) => t.claimId === claim.id && t.outcome === 'DELIVERED'),
  );
  await btn('Continuar como Miguel Almeida').click();
  await btn('Confirmar personagem').click();
  await btn('Aceitar convite').waitFor();
  check(
    'convite sem divulgação de patrimônio antes da identidade',
    await p.getByText(/Antes de revelar o patrimônio/).isVisible(),
  );
  await snap('convite-beneficiario');
  check(
    'comparação hipotética preserva catálogo da consulta',
    JSON.stringify(await req('/demo/jurisdictions')) === JSON.stringify(original),
  );
  check('nenhum erro JavaScript', errors.length === 0);
  console.log('DIFFERENTIALS ' + checks + '/' + checks);
} finally {
  await browser.close();
}
