import { ApiError, get as request } from '../../api/client';
type Actor = { id: string; name: string; role: string };
type Session = { positionId: string; csrfToken: string };
type Context = {
  actorId: string;
  role: string;
  positionId: string | null;
  csrfToken: string;
  actors: Actor[];
};
type Claim = { id: string; beneficiaryId: string; state: string };
type View = {
  caseId: string;
  version: number;
  sharedRevision: number;
  claims: Claim[];
  invitations?: { id: string; claimId: string }[];
};
type Opinion = {
  id: string;
  claimId: string;
  decision: { outcome: string; requiredDestination: string };
};
export type Scenario = 'A' | 'B';
export async function prepareScenario(scenario: Scenario, progress: (message: string) => void) {
  // Only explicit application rate-limit responses are safe to retry: the handler never ran.
  // Do not retry network failures, 5xx, or conflicts (the mutation may already have committed).
  let stage = '';
  let waitBudget = 65;
  const report = (message: string) => {
    stage = message;
    progress(message);
  };
  async function get<T>(path: string, body?: unknown, csrf?: string): Promise<T> {
    for (;;) {
      try {
        return await request<T>(path, body, csrf);
      } catch (e) {
        if (
          !(e instanceof ApiError) ||
          e.status !== 429 ||
          e.code !== 'RATE_LIMITED' ||
          !Number.isSafeInteger(e.retryAfterSeconds) ||
          path === '/demo/sessions'
        )
          throw e;
        const seconds = Math.max(1, e.retryAfterSeconds!);
        if (seconds > waitBudget) throw e;
        waitBudget -= seconds;
        for (let remaining = seconds; remaining > 0; remaining--) {
          progress(
            'Limite temporário. Continuando automaticamente em ' +
              remaining +
              ' s, sem reiniciar a família.',
          );
          await new Promise<void>((resolve) => setTimeout(resolve, 1000));
        }
        progress(stage);
      }
    }
  }
  // Only existing authorized domain commands. No seed endpoint, direct DB access or fabricated receipts.
  report('Criando uma família fictícia independente');
  const session = await get<Session>('/demo/sessions', { scenario });
  const position = await get<{ people: Actor[] }>('/positions/' + session.positionId);
  const beneficiaries = position.people.filter((a) => a.role === 'BENEFICIARY');
  const guards = position.people.filter((a) => a.role === 'GUARDIAN');
  const first = beneficiaries.find((a) => a.name.startsWith(scenario === 'A' ? 'Clara' : 'Lia'));
  const second = beneficiaries.find((a) => a.name.startsWith(scenario === 'A' ? 'Miguel' : 'Theo'));
  if (!first || !second || guards.length !== 3)
    throw new Error('O cenário fictício não corresponde ao roteiro.');
  await get(
    '/positions/' + session.positionId + '/instructions',
    {
      expectedVersion: 0,
      allocations: [
        { beneficiaryId: first.id, basisPoints: scenario === 'A' ? 6000 : 5000 },
        { beneficiaryId: second.id, basisPoints: scenario === 'A' ? 4000 : 5000 },
      ],
      guardianIds: guards.map((a) => a.id),
      text: 'Instrução fictícia preparada para a demonstração.',
    },
    session.csrfToken,
  );
  let ctx = await get<Context>('/demo/context');
  const role = (r: string) => {
    const a = ctx.actors.find((x) => x.role === r);
    if (!a) throw new Error('Perfil fictício indisponível.');
    return a;
  };
  const op = role('OPERATOR'),
    advisor = role('ADVISOR'),
    fin = role('FINANCIAL_AUTHORIZER');
  async function post<T = unknown>(path: string, body: unknown = {}) {
    return get<T>(path, body, ctx.csrfToken);
  }
  async function sw(actor: Actor) {
    if (ctx.actorId === actor.id) return;
    ctx = {
      ...ctx,
      ...(await post<{ actorId: string; role: string; csrfToken: string }>('/demo/role', {
        actorId: actor.id,
      })),
    };
  }
  report('Registrando o evento e a revisão documental fictícia');
  await sw(advisor);
  const k = await post<{ id: string }>('/cases', {
    positionId: session.positionId,
    expectedVersion: 1,
    eventFixture: 'DEATH_REPORTED',
  });
  const cp = '/cases/' + k.id;
  const death = await post<{ id: string }>(cp + '/evidence', {
    claimId: null,
    kind: 'DEATH',
    fixtureId: 'VALID_FIXTURE',
  });
  await sw(op);
  await post('/evidence/' + death.id + '/review', { decision: 'APPROVED' });
  const initial = await get<View>('/succession');
  const claim = (actor: Actor) => {
    const c = initial.claims.find((x) => x.beneficiaryId === actor.id);
    if (!c) throw new Error('Solicitação fictícia não encontrada.');
    return c.id;
  };
  const c1 = claim(first),
    c2 = claim(second);
  for (const [actor, id] of [
    [first, c1],
    [second, c2],
  ] as const) {
    await post(cp + '/invitations', { claimId: id });
    await sw(actor);
    const inbox = await get<View>('/succession');
    const inv = inbox.invitations?.find((i) => i.claimId === id);
    if (!inv) throw new Error('Convite fictício não encontrado.');
    await post('/invitations/claim', { invitationId: inv.id });
    const proofs: string[] = [];
    const kinds = [
      'IDENTITY',
      'DOCUMENT',
      ...(actor.id === second.id || scenario === 'B' ? ['RESIDENCE'] : []),
    ];
    for (const kind of kinds)
      proofs.push(
        (
          await post<{ id: string }>(cp + '/evidence', {
            claimId: id,
            kind,
            fixtureId: 'VALID_FIXTURE',
          })
        ).id,
      );
    await sw(op);
    for (const id of proofs) await post('/evidence/' + id + '/review', { decision: 'APPROVED' });
  }
  report('Registrando as duas confirmações independentes');
  for (const g of guards.slice(0, 2)) {
    await sw(g);
    const v = await get<View>('/succession');
    await post(cp + '/attestations', {
      expectedSharedRevision: v.sharedRevision,
      decision: 'CONFIRM',
    });
  }
  if (scenario === 'B') {
    report('Preparando a proteção de Lia e seus comprovantes');
    await sw(advisor);
    const link = await post<{ representativeId: string }>('/claims/' + c1 + '/representation', {
      expectedVersion: 0,
      fixture: 'VALID_LINK_FIXTURE',
    });
    ctx = await get<Context>('/demo/context');
    const rep = ctx.actors.find((x) => x.id === link.representativeId);
    if (!rep) throw new Error('Representante fictício não encontrado.');
    await sw(rep);
    const proofs = [];
    for (const kind of ['REPRESENTATION', 'SUPERVISED_ACCOUNT'])
      proofs.push(
        (
          await post<{ id: string }>(cp + '/evidence', {
            claimId: c1,
            kind,
            fixtureId: 'VALID_FIXTURE',
          })
        ).id,
      );
    await sw(op);
    for (const id of proofs) await post('/evidence/' + id + '/review', { decision: 'APPROVED' });
  }
  report('Aplicando as regras jurisdicionais');
  await sw(op);
  const v = await get<View>('/succession');
  await post(cp + '/opinions', { expectedVersion: v.version });
  const opinions = (await get<{ opinions: Opinion[] }>(cp + '/opinions')).opinions;
  const o1 = opinions.find((o) => o.claimId === c1),
    o2 = opinions.find((o) => o.claimId === c2);
  if (
    !o1 ||
    !o2 ||
    o1.decision.outcome !== 'ELIGIBLE' ||
    o2.decision.outcome !== (scenario === 'A' ? 'ELIGIBLE' : 'DENIED')
  )
    throw new Error('O parecer não corresponde ao cenário esperado.');
  if (scenario === 'B') {
    // Stop before any contest window or payment. Judge sees permitted supervised path vs explicit denial.
    return {
      caseId: k.id,
      scenario,
      actorId: op.id,
      checkpoint: 'POLICY_REVIEW',
      prepared:
        'Registro, comunicação, provas, quórum e pareceres. Nenhuma janela, cotação ou saída criada.',
    };
  }
  report('Preparando escolhas, prazos e cotações — sem executar');
  for (const o of [o1, o2]) await post(cp + '/windows', { claimId: o.claimId, opinionId: o.id });
  await sw(first);
  await post('/claims/' + c1 + '/choice', { action: 'PORTABILITY' });
  await sw(second);
  await post('/claims/' + c2 + '/choice', { action: 'REDEMPTION' });
  await sw(op);
  await post('/demo/clock', { step: 'NEXT_WINDOW' });
  await post('/claims/' + c1 + '/approve');
  await post('/demo/clock', { step: 'NEXT_WINDOW' });
  await post('/claims/' + c2 + '/approve');
  // Clara's preliminary approval expires in 7 simulated days; the difference in windows is 8.
  // Renew explicitly after reaching the second window; never adjust expiry directly.
  await post('/claims/' + c1 + '/approve');
  await sw(first);
  await post('/claims/' + c1 + '/quotes');
  await sw(second);
  await post('/claims/' + c2 + '/quotes');
  await sw(fin);
  return {
    caseId: k.id,
    scenario,
    actorId: fin.id,
    checkpoint: 'FINANCIAL_REVIEW',
    prepared:
      'Registro, comunicação, provas, quórum, pareceres, prazos simulados, escolhas, revisão institucional e cotações. Autorizações financeiras e execução ainda pendentes.',
  };
}
