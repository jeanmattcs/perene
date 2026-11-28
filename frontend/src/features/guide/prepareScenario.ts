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
export type Checkpoint = {
  step: number;
  title: string;
  description: string;
  action: string;
  role: string;
  rows?: { label: string; value: string }[];
  docId?: string;
  tone?: 'warning' | 'success';
  result?: string;
};
type Walkthrough = (checkpoint: Checkpoint) => Promise<void>;
type Quote = {
  id: string;
  action: string;
  units: number;
  grossCents: number;
  feeCents: number;
  netCents: number;
  authorized?: boolean;
};
type Receipt = {
  action: string;
  units: number;
  grossCents: number;
  feeCents: number;
  netCents: number;
};
const usd = (c: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(c / 100);
const qty = (n: number) => n.toLocaleString('pt-BR') + ' cotas';
export async function prepareScenario(
  scenario: Scenario,
  progress: (message: string) => void,
  walkthrough?: Walkthrough,
) {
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
  if (walkthrough) {
    await walkthrough({
      step: 1,
      role: 'Titular do patrimônio',
      title: 'A vontade já está registrada',
      description:
        'A Perene guardou a distribuição e criou um termo com assinatura de demonstração. Uma alteração futura gera uma nova versão, sem apagar a anterior.',
      rows: [
        { label: first.name, value: scenario === 'A' ? '60%' : '50%' },
        { label: second.name, value: scenario === 'A' ? '40%' : '50%' },
        { label: 'Pessoas de confiança', value: '3 selecionadas' },
      ],
      action: 'Comunicar o falecimento fictício',
      tone: 'success',
    });
  }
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
  if (walkthrough) {
    const invalid = await post<{ id: string }>(cp + '/evidence', {
      claimId: null,
      kind: 'DEATH',
      fixtureId: 'TAMPERED_FIXTURE',
    });
    await sw(op);
    await walkthrough({
      step: 2,
      role: 'Operador do cartório',
      title: 'Este documento foi adulterado',
      description:
        'O assessor apresentou uma certidão fictícia cujo conteúdo mudou após a assinatura. Examine o documento: a aprovação está bloqueada pela validação do servidor.',
      docId: invalid.id,
      tone: 'warning',
      action: 'Rejeitar e solicitar correção',
      result: 'O processo não pode prosseguir com uma certidão inválida.',
    });
    await post('/evidence/' + invalid.id + '/review', {
      decision: 'REJECTED',
      reason: 'SIGNATURE_INVALID',
    });
    await sw(advisor);
  }
  const death = await post<{ id: string }>(cp + '/evidence', {
    claimId: null,
    kind: 'DEATH',
    fixtureId: 'VALID_FIXTURE',
  });
  await sw(op);
  if (walkthrough)
    await walkthrough({
      step: 2,
      role: 'Operador do cartório',
      title: 'Agora revise a certidão corrigida',
      description:
        'O assessor enviou uma nova versão. Compare o nome e a data do evento. A assinatura íntegra não comprova por si só a realidade do óbito; a decisão cabe ao operador fictício.',
      docId: death.id,
      action: 'Conferi os dados: aprovar documento',
      tone: 'success',
    });
  await post('/evidence/' + death.id + '/review', { decision: 'APPROVED' });
  const initial = await get<View>('/succession');
  const claim = (actor: Actor) => {
    const c = initial.claims.find((x) => x.beneficiaryId === actor.id);
    if (!c) throw new Error('Solicitação fictícia não encontrada.');
    return c.id;
  };
  const c1 = claim(first),
    c2 = claim(second);
  if (walkthrough)
    await walkthrough({
      step: 3,
      role: 'Operador do cartório',
      title: 'Encontrar quem tem direito',
      description:
        'Os beneficiários ainda precisam receber um convite individual e confirmar a identidade. Um contato desatualizado não pode revelar o patrimônio a terceiros.',
      rows: [
        { label: first.name, value: 'Convite individual' },
        { label: second.name, value: 'Contato principal desatualizado' },
      ],
      action: 'Testar comunicação com os beneficiários',
    });
  if (walkthrough) {
    const failed = await post<{ sent: boolean }>(cp + '/invitations', {
      claimId: c2,
      channel: 'PRIMARY',
    });
    if (failed.sent) throw new Error('O cenário de contato não apresentou a falha esperada.');
    await walkthrough({
      step: 3,
      role: 'Operador do cartório',
      title: 'O primeiro contato falhou',
      description:
        'A tentativa ficou registrada no histórico. Nenhum convite foi entregue pelo contato desatualizado. Vamos usar a caixa de entrada privada fictícia, sem enviar mensagens reais.',
      tone: 'warning',
      action: 'Usar canal alternativo e verificar identidades',
    });
  }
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
  if (walkthrough)
    await walkthrough({
      step: 4,
      role: 'Pessoas de confiança',
      title: 'Uma pessoa sozinha não decide',
      description:
        'Os beneficiários já apresentaram os comprovantes e foram revisados. Agora duas das três pessoas de confiança precisam confirmar o evento. A demonstração registra as duas confirmações em perfis distintos.',
      action: 'Registrar confirmações e aplicar regras',
    });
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
  if (walkthrough)
    await walkthrough({
      step: 4,
      role: 'Operador do cartório',
      title: scenario === 'A' ? 'Os dois pedidos podem avançar' : 'As regras protegem quem precisa',
      description:
        scenario === 'A'
          ? 'Os pareceres foram emitidos com base nas provas revisadas e regras das jurisdições fictícias. Isso ainda não autoriza movimentar bens.'
          : 'Lia é menor e só pode receber por meio de uma conta supervisionada. Theo está sujeito a uma regra que impede o recebimento direto. Nenhuma saída foi feita.',
      rows: [
        {
          label: first.name,
          value:
            o1.decision.requiredDestination === 'SUPERVISED'
              ? 'Conta supervisionada'
              : 'Condições atendidas',
        },
        {
          label: second.name,
          value: o2.decision.outcome === 'DENIED' ? 'Recebimento impedido' : 'Condições atendidas',
        },
      ],
      action:
        scenario === 'A' ? 'Preparar as duas formas de recebimento' : 'Testar uma contestação',
      tone: 'success',
    });
  if (scenario === 'B') {
    if (walkthrough) {
      await sw(role('HOLDER'));
      await post(cp + '/disputes', { reason: 'BENEFICIARY_CONFLICT' });
      const blocked = await get<View & { contests: number; state: string }>('/succession');
      if (!blocked.contests || blocked.state !== 'ON_HOLD')
        throw new Error('Não foi possível confirmar o bloqueio do processo.');
      await walkthrough({
        step: 5,
        role: 'Titular do patrimônio',
        title: 'Contestação registrada: processo bloqueado',
        description:
          'O sistema impede as movimentações pendentes até a resolução do conflito. Nenhuma transferência foi executada.',
        rows: [
          { label: 'Situação', value: 'Em revisão por contestação' },
          { label: 'Contestações abertas', value: String(blocked.contests) },
        ],
        tone: 'warning',
        action: 'Conferir histórico e terminar',
      });
      return {
        caseId: k.id,
        scenario,
        actorId: ctx.actorId,
        checkpoint: 'GUIDED_COMPLETE',
        prepared: 'Contestação registrada, processo bloqueado e nenhum patrimônio transferido.',
      };
    }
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
  if (walkthrough) {
    for (const [actor, id] of [
      [first, c1],
      [second, c2],
    ] as const) {
      await sw(fin);
      const q = (await get<{ quote: Quote | null }>('/claims/' + id + '/quotes/current')).quote;
      if (!q) throw new Error('A proposta de recebimento não está disponível.');
      const rows = [
        { label: 'Beneficiário', value: actor.name },
        { label: 'Cotas', value: qty(q.units) },
        ...(q.action === 'REDEMPTION'
          ? [
              { label: 'Valor bruto', value: usd(q.grossCents) },
              { label: 'Penalidade', value: usd(q.feeCents) },
              { label: 'Valor líquido', value: usd(q.netCents) },
            ]
          : [{ label: 'Forma de recebimento', value: 'Manter as cotas, sem crédito em dinheiro' }]),
      ];
      await walkthrough({
        step: 5,
        role: 'Autorizador financeiro',
        title: 'Confira a proposta de ' + actor.name,
        description:
          'Esta é a proposta calculada pela API. Autorizar não transfere nada: o beneficiário ainda precisa confirmar.',
        rows,
        action: 'Autorizar esta proposta',
      });
      await post('/quotes/' + q.id + '/authorize');
      await sw(actor);
      const authorized = (await get<{ quote: Quote | null }>('/claims/' + id + '/quotes/current'))
        .quote;
      if (!authorized?.authorized || authorized.id !== q.id)
        throw new Error('A autorização não foi confirmada.');
      await walkthrough({
        step: 5,
        role: actor.name + ' · beneficiário',
        title: 'A decisão final é do beneficiário',
        description:
          'A autorização independente foi registrada. Agora confirme a operação fictícia; nenhum dinheiro real será movimentado.',
        rows,
        action: 'Confirmar e executar simulação',
        tone: 'success',
      });
      await post('/claims/' + id + '/execute', {
        quoteId: q.id,
        idempotencyKey: crypto.randomUUID(),
      });
      const settlement = await get<{ claims: { claimId: string; receipt: Receipt | null }[] }>(
        cp + '/settlement',
      );
      const receipt = settlement.claims.find((x) => x.claimId === id)?.receipt;
      if (!receipt)
        throw new Error(
          'O comprovante não está disponível. Confira o processo antes de tentar novamente.',
        );
      await walkthrough({
        step: 5,
        role: actor.name + ' · beneficiário',
        title: 'Comprovante emitido',
        description:
          'A movimentação simulada foi registrada e o comprovante veio da operação concluída no servidor.',
        rows: [
          { label: 'Cotas', value: qty(receipt.units) },
          ...(receipt.action === 'REDEMPTION'
            ? [{ label: 'Valor líquido', value: usd(receipt.netCents) }]
            : [{ label: 'Resultado', value: 'Cotas mantidas' }]),
        ],
        action:
          actor.id === first.id
            ? 'Continuar com o próximo beneficiário'
            : 'Conferir histórico e terminar',
        tone: 'success',
      });
    }
    await sw(role('HOLDER'));
    return {
      caseId: k.id,
      scenario,
      actorId: ctx.actorId,
      checkpoint: 'GUIDED_COMPLETE',
      prepared:
        'As duas operações fictícias foram confirmadas por seus beneficiários e os comprovantes foram emitidos.',
    };
  }
  return {
    caseId: k.id,
    scenario,
    actorId: fin.id,
    checkpoint: 'FINANCIAL_REVIEW',
    prepared:
      'Registro, comunicação, provas, quórum, pareceres, prazos simulados, escolhas, revisão institucional e cotações. Autorizações financeiras e execução ainda pendentes.',
  };
}
