import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
// Extract the pure exported decision function from its TSX module, before the UI.
// The compiler removes type imports; no React runtime is needed for these cases.
const source = await readFile(
  new URL('./src/features/guide/ContextualGuide.tsx', import.meta.url),
  'utf8',
);
const code = ts.transpileModule(source.slice(0, source.indexOf('const roles:')), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { getHint } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
);
const ctx = (role, scenario = 'B') => ({ role, scenario });
const claim = (id, state = 'VERIFIED', rep = null) => ({
  id,
  beneficiaryId: 'person-' + id,
  state,
  representation: rep,
});
const op = (id, outcome = 'ELIGIBLE', missingEvidence = [], destination = 'DIRECT') => ({
  current: true,
  claimId: id,
  beneficiaryId: 'person-' + id,
  decision: { outcome, missingEvidence, requiredDestination: destination },
});
const row = (id, opts = {}) => ({
  claimId: id,
  beneficiaryId: 'person-' + id,
  closesAt: null,
  choice: null,
  approvalExpires: null,
  receipt: null,
  ...opts,
});
const ev = (id, kind, status = 'APPROVED') => ({ claimId: id, kind, status, current: true });
const base = (claims, opinions = [], rows = [], evidence = []) => ({
  caseId: 'case',
  positionVersion: 1,
  state: 'ACTIVE',
  deathApproved: true,
  confirmations: 2,
  contests: 0,
  claims,
  opinions,
  evidence,
  settlement: { now: '2026-12-03T12:00:00Z', claims: rows },
});
const a = claim('a'),
  b = claim('b'),
  m = claim('m', 'VERIFIED', { minor: true, representativeId: 'rep-m' });
const approvedRepresentation = [ev('m', 'REPRESENTATION'), ev('m', 'SUPERVISED_ACCOUNT')];
const open = { closesAt: '2026-12-04T12:00:00Z' },
  elapsed = { closesAt: '2026-12-02T12:00:00Z', choice: 'REDEMPTION' },
  ready = { ...elapsed, approvalExpires: '2026-12-03T12:05:00Z' };
let count = 0;
function test(name, role, view, expect) {
  const h = getHint(ctx(role), view);
  for (const [key, val] of Object.entries(expect))
    assert.equal(h[key], val, name + ' / ' + key + ' / ' + JSON.stringify(h));
  console.log('PASS ' + name);
  count++;
}
test('parcial: um parecer não encerra análise', 'OPERATOR', base([a, b], [op('a')]), {
  section: 'review',
  title: 'Emita as decisões',
});
test(
  'Duarte: impedimento de Theo não bloqueia Lia',
  'OPERATOR',
  base(
    [b, m],
    [op('b', 'DENIED'), op('m', 'ELIGIBLE', [], 'SUPERVISED')],
    [row('b'), row('m')],
    approvedRepresentation,
  ),
  { section: 'receiving', title: 'Abra o prazo de contestação' },
);
test(
  'Duarte: escolha pelo representante vigente',
  'OPERATOR',
  base(
    [b, m],
    [op('b', 'DENIED'), op('m', 'ELIGIBLE', [], 'SUPERVISED')],
    [row('b'), row('m', open)],
    approvedRepresentation,
  ),
  { role: 'REPRESENTATIVE', actorId: 'rep-m', section: 'receiving' },
);
test(
  'beneficiário concluído não é indicado',
  'OPERATOR',
  base([claim('a', 'SETTLED'), b], [op('a'), op('b')], [row('a', { receipt: {} }), row('b', open)]),
  { role: 'BENEFICIARY', actorId: 'person-b' },
);
test(
  'proposta pronta tem prioridade sobre outro prazo',
  'OPERATOR',
  base([a, b], [op('a'), op('b')], [row('a', open), row('b', ready)]),
  { role: 'BENEFICIARY', actorId: 'person-b' },
);
test(
  'beneficiário com identificação pendente é selecionado',
  'OPERATOR',
  base([a, claim('b', 'CLAIMED')]),
  { actorId: 'person-b', role: 'BENEFICIARY' },
);
test(
  'representante com provas prontas continua no recebimento',
  'REPRESENTATIVE',
  base([m], [op('m', 'ELIGIBLE', [], 'SUPERVISED')], [row('m', ready)], approvedRepresentation),
  { section: 'receiving', title: 'Confira a proposta supervisionada' },
);
test(
  'representante sem prova retorna à comprovação',
  'REPRESENTATIVE',
  base([m], [], [], [ev('m', 'REPRESENTATION')]),
  { section: 'people', title: 'Comprove o vínculo' },
);
test(
  'parecer impeditivo orienta a decisão',
  'BENEFICIARY',
  base([a], [op('a', 'DENIED')], [row('a')]),
  { section: 'review' },
);
test(
  'contestação tem prioridade sobre recebimento',
  'OPERATOR',
  { ...base([a], [op('a')], [row('a', ready)]), contests: 1, state: 'ON_HOLD' },
  { title: 'Movimentações bloqueadas' },
);
test(
  'encerramento indica resultado',
  'OPERATOR',
  { ...base([claim('a', 'SETTLED')]), state: 'SETTLED' },
  { section: 'history' },
);
test(
  'prazo ainda aberto retorna operador',
  'BENEFICIARY',
  base([a], [op('a')], [row('a', { ...open, choice: 'REDEMPTION' })]),
  { role: 'OPERATOR', section: 'receiving' },
);
test(
  'pendência documental indica beneficiário correto',
  'OPERATOR',
  base([a, b], [op('a', 'DENIED'), op('b', 'PENDING', ['RESIDENCE'])], [row('a'), row('b')]),
  { role: 'BENEFICIARY', actorId: 'person-b' },
);
test(
  'beneficiário com residência pendente abre seus comprovantes',
  'BENEFICIARY',
  base([b], [op('b', 'PENDING', ['RESIDENCE'])], [row('b')]),
  { section: 'people', title: 'Complete os comprovantes indicados' },
);
console.log('GUIDANCE ' + count + '/' + count);
