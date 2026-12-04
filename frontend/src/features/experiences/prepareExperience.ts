import { get } from '../../api/client';
import type { Actor, Context, View, Opinion } from '../succession/types';

export type Experience = 'preflight' | 'document' | 'contest' | 'quote' | 'supervised' | 'contact';
type Session = { positionId: string; csrfToken: string };
type Position = { people: Actor[] };
type Created = { id: string };

// Only the existing synthetic demo API is used. No direct database writes,
// real identities, automatic financial authorization or execution.
export async function prepareExperience(
  kind: Experience,
  progress: (stage: string) => void,
): Promise<string> {
  const scenario = kind === 'preflight' || kind === 'supervised' ? 'B' : 'A';
  progress('Criando uma família fictícia independente');
  const session = await get<Session>('/demo/sessions', { scenario });
  const position = '/positions/' + session.positionId;
  const p = await get<Position>(position);
  const people = p.people.filter((a) => a.role === 'BENEFICIARY');
  const guardians = p.people.filter((a) => a.role === 'GUARDIAN');
  if (people.length !== 2 || guardians.length < 2)
    throw Error('A composição do cenário mudou. Consulte a sessão criada.');
  progress('Registrando as instruções fictícias');
  await get(
    position + '/instructions',
    {
      expectedVersion: 0,
      allocations: people.map((a) => ({
        beneficiaryId: a.id,
        basisPoints: scenario === 'B' ? 5000 : a.name.startsWith('Clara') ? 6000 : 4000,
      })),
      guardianIds: guardians.map((a) => a.id),
      text: 'Instrução fictícia para experiência preparada.',
    },
    session.csrfToken,
  );
  if (kind === 'preflight') return '/?view=registry#preflight';
  let ctx = await get<Context>('/demo/context');
  const actor = (role: string) => {
    const a = ctx.actors.find((x) => x.role === role);
    if (!a) throw Error('Papel necessário indisponível: ' + role);
    return a;
  };
  const post = <T>(path: string, body: unknown = {}) => get<T>(path, body, ctx.csrfToken);
  const switchTo = async (a: Actor) => {
    if (ctx.actorId !== a.id)
      ctx = {
        ...ctx,
        ...(await post<Pick<Context, 'actorId' | 'role' | 'csrfToken'>>('/demo/role', {
          actorId: a.id,
        })),
      };
  };
  const op = actor('OPERATOR'),
    advisor = actor('ADVISOR');
  await switchTo(op);
  progress('Abrindo a sucessão simulada');
  const c = await post<Created>('/cases', {
    positionId: session.positionId,
    expectedVersion: 1,
    eventFixture: 'DEATH_REPORTED',
  });
  const base = '/cases/' + c.id;
  const initial = await get<View>('/succession');
  const claim = (a: Actor) => {
    const x = initial.claims?.find((y) => y.beneficiaryId === a.id);
    if (!x) throw Error('Solicitação não encontrada no cenário.');
    return x.id;
  };
  await switchTo(advisor);
  const death = await post<Created>(base + '/evidence', {
    claimId: null,
    kind: 'DEATH',
    fixtureId: kind === 'document' ? 'TAMPERED_FIXTURE' : 'VALID_FIXTURE',
  });
  await switchTo(op);
  if (kind === 'document') return '/?view=succession&section=documents&document=' + death.id;
  // Review only synthetic fixtures in this explicitly prepared demo. The
  // actual review endpoint records each action under its proper demo role.
  const review = (id: string) =>
    post('/evidence/' + id + '/review', { decision: 'APPROVED', reason: 'REVIEW_CONFIRMED' });
  await review(death.id);
  if (kind === 'contest') {
    await switchTo(actor('HOLDER'));
    await post(base + '/disputes', { reason: 'BENEFICIARY_CONFLICT' });
    await switchTo(op);
    const state = await get<View>('/succession');
    if (!state.contests && state.state !== 'ON_HOLD') throw Error('O bloqueio não foi confirmado.');
    return '/?view=succession&section=receiving';
  }
  if (kind === 'contact') {
    const beneficiary = people.find((a) => a.name.startsWith('Miguel'));
    if (!beneficiary) throw Error('Beneficiário fictício indisponível.');
    const attempt = await post<{ sent: boolean; reason?: string }>(base + '/invitations', {
      claimId: claim(beneficiary),
      channel: 'PRIMARY',
    });
    if (attempt.sent || attempt.reason !== 'STALE_CONTACT')
      throw Error('O contato desatualizado não foi confirmado.');
    return '/?view=succession&section=people';
  }
  const target = people.find((a) => a.name.startsWith(scenario === 'B' ? 'Lia' : 'Clara'));
  if (!target) throw Error('Beneficiário esperado não encontrado.');
  const id = claim(target);
  const path = '/claims/' + id;
  progress('Preparando os comprovantes fictícios');
  await post(base + '/invitations', { claimId: id });
  await switchTo(target);
  const v = await get<View>('/succession');
  const invitation = v.invitations?.find((i) => i.claimId === id);
  if (!invitation) throw Error('Convite não encontrado.');
  await post('/invitations/claim', { invitationId: invitation.id });
  const proofs: Created[] = [];
  for (const proof of scenario === 'B'
    ? ['IDENTITY', 'DOCUMENT', 'RESIDENCE']
    : ['IDENTITY', 'DOCUMENT'])
    proofs.push(
      await post<Created>(base + '/evidence', {
        claimId: id,
        kind: proof,
        fixtureId: 'VALID_FIXTURE',
      }),
    );
  await switchTo(op);
  for (const proof of proofs) await review(proof.id);
  progress('Registrando confirmações independentes fictícias');
  for (const guardian of guardians.slice(0, 2)) {
    await switchTo(guardian);
    const v = await get<View>('/succession');
    await post(base + '/attestations', {
      expectedSharedRevision: v.sharedRevision,
      decision: 'CONFIRM',
    });
  }
  let receiver = target;
  if (kind === 'supervised') {
    progress('Preparando a representação supervisionada');
    await switchTo(advisor);
    const link = await post<{ representativeId: string }>(path + '/representation', {
      expectedVersion: 0,
      fixture: 'VALID_LINK_FIXTURE',
    });
    ctx = await get<Context>('/demo/context');
    const representative = ctx.actors.find((a) => a.id === link.representativeId);
    if (!representative) throw Error('Representante não encontrado.');
    receiver = representative;
    await switchTo(receiver);
    const docs: Created[] = [];
    for (const proof of ['REPRESENTATION', 'SUPERVISED_ACCOUNT'])
      docs.push(
        await post<Created>(base + '/evidence', {
          claimId: id,
          kind: proof,
          fixtureId: 'VALID_FIXTURE',
        }),
      );
    await switchTo(op);
    for (const doc of docs) await review(doc.id);
  }
  progress('Preparando parecer, prazo e cotação');
  await switchTo(op);
  const current = await get<View>('/succession');
  await post(base + '/opinions', { expectedVersion: current.version });
  const opinions = await get<{ opinions: Opinion[] }>(base + '/opinions');
  const opinion = opinions.opinions.find(
    (o) => o.claimId === id && o.current && o.decision.outcome === 'ELIGIBLE',
  );
  if (!opinion || (kind === 'supervised' && opinion.decision.requiredDestination !== 'SUPERVISED'))
    throw Error('O parecer não autoriza a modalidade esperada.');
  await post(base + '/windows', { claimId: id, opinionId: opinion.id });
  await switchTo(receiver);
  await post(path + '/choice', { action: 'REDEMPTION' });
  await switchTo(op);
  await post('/demo/clock', { step: 'NEXT_WINDOW' });
  await post(path + '/approve');
  await switchTo(receiver);
  const quote = await post<{ authorized?: boolean; destinationKind?: string }>(path + '/quotes');
  if (quote.authorized || (kind === 'supervised' && quote.destinationKind !== 'SUPERVISED'))
    throw Error('A cotação não corresponde ao cenário esperado.');
  // Stop here: the visitor must review and authorize/execute through the UI.
  return '/?view=succession&section=receiving';
}
