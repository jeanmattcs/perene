import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = process.env.PERENE_BROWSER_BASE ?? 'http://127.0.0.1:5080';
const dir = process.env.PERENE_JOURNEY_OUTPUT ?? resolve('../local-data/value-audit');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PERENE_CHROMIUM,
});
const c = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
});
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let csrf, ctx;
async function request(path, data, status = 200) {
  const res = await c.request.fetch(base + '/api/v1' + path, {
    method: data === undefined ? 'GET' : 'POST',
    ...(data === undefined ? {} : { data, headers: csrf ? { 'X-Perene-CSRF': csrf } : {} }),
  });
  assert.equal(res.status(), status, path + ' ' + (await res.text()));
  return res.json();
}
const get = (path) => request(path);
const post = (path, data = {}, status = 200) => request(path, data, status);
const switchTo = async (a) => {
  const out = await post('/demo/role', { actorId: a.id });
  csrf = out.csrfToken;
  ctx = { ...ctx, ...out };
};
const check = (name, condition) => {
  assert.ok(condition, name);
  console.log('PASS ' + name);
};
const role = (r) => ctx.actors.find((a) => a.role === r);
const button = (n) => p.getByRole('button', { name: n, exact: true });
try {
  const session = await post('/demo/sessions', { scenario: 'A' }, 201);
  csrf = session.csrfToken;
  const pos = '/positions/' + session.positionId,
    position = await get(pos),
    people = position.people.filter((a) => a.role === 'BENEFICIARY'),
    guardians = position.people.filter((a) => a.role === 'GUARDIAN');
  const clara = people.find((a) => a.name.startsWith('Clara')),
    miguel = people.find((a) => a.name.startsWith('Miguel'));
  await post(
    pos + '/instructions',
    {
      expectedVersion: 0,
      allocations: [
        { beneficiaryId: clara.id, basisPoints: 6000 },
        { beneficiaryId: miguel.id, basisPoints: 4000 },
      ],
      guardianIds: guardians.map((a) => a.id),
      text: 'Validação do resultado familiar',
    },
    201,
  );
  ctx = await get('/demo/context');
  csrf = ctx.csrfToken;
  await switchTo(role('OPERATOR'));
  const cas =
    '/cases/' +
    (
      await post(
        '/cases',
        { positionId: session.positionId, expectedVersion: 1, eventFixture: 'DEATH_REPORTED' },
        201,
      )
    ).id;
  const claims = (await get('/succession')).claims,
    cl = (a) => claims.find((x) => x.beneficiaryId === a.id).id;
  await switchTo(role('ADVISOR'));
  const death = await post(
    cas + '/evidence',
    { claimId: null, kind: 'DEATH', fixtureId: 'VALID_FIXTURE' },
    201,
  );
  await switchTo(role('OPERATOR'));
  await post('/evidence/' + death.id + '/review', { decision: 'APPROVED' });
  for (const a of [clara, miguel]) {
    await post(cas + '/invitations', { claimId: cl(a) }, 201);
    if (a === clara) {
      await p.goto(base + '/?view=succession&section=people');
      await button('Continuar como Clara Almeida').click();
      check(
        'atalho escolhe Clara e mantém papel até confirmação',
        (await p.locator('.process-role-switch select').inputValue()) === clara.id &&
          (await get('/demo/context')).actorId === ctx.actorId,
      );
      await button('Confirmar personagem').click();
      await button('Aceitar convite').waitFor();
      ctx = await get('/demo/context');
      csrf = ctx.csrfToken;
      check('troca explícita abre a caixa de Clara', ctx.actorId === clara.id);
    } else await switchTo(a);
    const inv = (await get('/succession')).invitations[0];
    await post('/invitations/claim', { invitationId: inv.id });
    const ids = [];
    for (const kind of ['IDENTITY', 'DOCUMENT', ...(a === miguel ? ['RESIDENCE'] : [])])
      ids.push(
        (await post(cas + '/evidence', { claimId: cl(a), kind, fixtureId: 'VALID_FIXTURE' }, 201))
          .id,
      );
    await switchTo(role('OPERATOR'));
    for (const id of ids) await post('/evidence/' + id + '/review', { decision: 'APPROVED' });
  }
  for (const g of guardians.slice(0, 2)) {
    await switchTo(g);
    const v = await get('/succession');
    await post(cas + '/attestations', {
      expectedSharedRevision: v.sharedRevision,
      decision: 'CONFIRM',
    });
  }
  await switchTo(role('OPERATOR'));
  await post(cas + '/opinions', { expectedVersion: (await get('/succession')).version }, 201);
  const ops = (await get(cas + '/opinions')).opinions;
  for (const a of [clara, miguel]) {
    await switchTo(role('OPERATOR'));
    await post(
      cas + '/windows',
      { claimId: cl(a), opinionId: ops.find((o) => o.claimId === cl(a) && o.current).id },
      201,
    );
    await switchTo(a);
    await post(
      '/claims/' + cl(a) + '/choice',
      { action: a === clara ? 'PORTABILITY' : 'REDEMPTION' },
      201,
    );
    await switchTo(role('OPERATOR'));
    await post('/demo/clock', { step: 'NEXT_WINDOW' });
    await post('/claims/' + cl(a) + '/approve');
    await switchTo(a);
    const q = await post('/claims/' + cl(a) + '/quotes', {}, 201);
    await switchTo(role('FINANCIAL_AUTHORIZER'));
    await post('/quotes/' + q.id + '/authorize');
    await switchTo(a);
    await post(
      '/claims/' + cl(a) + '/execute',
      { quoteId: q.id, idempotencyKey: randomUUID() },
      201,
    );
  }
  await switchTo(role('OPERATOR'));
  assert.equal((await get('/succession')).state, 'SETTLED');
  await p.goto(base + '/?view=succession&section=history');
  await p.getByRole('heading', { name: 'O que a família recebeu' }).waitFor();
  const summary = await p.locator('.value-outcome').innerText();
  check(
    'conclusão familiar exibe duas operações registradas',
    summary.includes('Clara Almeida') &&
      summary.includes('14.400 cotas mantidas') &&
      summary.includes('Miguel Almeida') &&
      summary.includes('91.200,00') &&
      summary.includes('líquidos recebidos'),
  );
  await p.screenshot({ path: dir + '/81-conclusao-familia.png', fullPage: true });
  await switchTo(clara);
  await p.goto(base + '/?view=succession&section=history');
  await p.locator('.value-outcome').waitFor();
  const own = await p.locator('.value-outcome').innerText();
  check(
    'beneficiário não vê recebimento alheio',
    own.includes('14.400 cotas mantidas') &&
      !own.includes('Miguel Almeida') &&
      !own.includes('91.200,00'),
  );
  check('nenhum erro JavaScript', errors.length === 0);
  console.log('FINAL DOSSIER PASS');
} finally {
  await browser.close();
}
