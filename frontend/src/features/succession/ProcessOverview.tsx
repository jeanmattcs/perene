import type { Context, View } from './types';
import { labels } from './labels';
import { Icon } from '../../components/icons';
import { Kpi, Ring, SegmentBar } from '../../components/charts';

export type Section = 'overview' | 'people' | 'documents' | 'review' | 'receiving' | 'history';
export type NextAction = {
  title: string;
  detail: string;
  section?: Section;
  label?: string;
  tone: 'neutral' | 'success' | 'warning';
};
export const sections: { id: Section; label: string; description: string }[] = [
  { id: 'overview', label: 'Visão geral', description: 'Situação e próximos passos' },
  { id: 'people', label: 'Pessoas', description: 'Convites, vínculos e confirmações' },
  { id: 'documents', label: 'Documentos', description: 'Enviar e conferir comprovantes' },
  { id: 'review', label: 'Análise do caso', description: 'Decisões e regras de proteção' },
  { id: 'receiving', label: 'Recebimento', description: 'Escolha, autorização e resultado' },
  { id: 'history', label: 'Histórico', description: 'Dossiê e comprovantes' },
];
export function nextAction(ctx: Context, view: View): NextAction {
  const own = view.claims?.[0];
  const ownEvidence = (view.evidence ?? []).filter((e) => e.current && e.claimId === own?.id);
  const ownOpinion = view.opinions?.find((o) => o.current && o.claimId === own?.id);
  const ownRow = view.settlement?.claims.find((r) => r.claimId === own?.id);
  const terminal = view.state === 'SETTLED' || view.state === 'REVOKED';
  if (
    view.state === 'SETTLED' ||
    (own?.state === 'SETTLED' && ['BENEFICIARY', 'REPRESENTATIVE'].includes(ctx.role))
  )
    return {
      title: 'Recebimento concluído',
      detail:
        'Não há mais ações necessárias para este recebimento. Você pode consultar os comprovantes e o histórico.',
      section: 'history',
      label: 'Ver dossiê e comprovantes',
      tone: 'success',
    };
  if (terminal)
    return {
      title: 'Registro revogado',
      detail:
        'As movimentações pendentes foram interrompidas. Consulte o histórico; operações já concluídas permanecem registradas.',
      section: 'history',
      label: 'Consultar histórico',
      tone: 'warning',
    };
  if (view.contests || view.state === 'ON_HOLD')
    return {
      title: 'O processo está em revisão',
      detail:
        ctx.role === 'OPERATOR'
          ? 'Existe uma contestação que precisa ser resolvida antes de continuar.'
          : 'Existe uma contestação. Nenhuma movimentação pendente pode ocorrer enquanto o conflito estiver aberto.',
      section: ctx.role === 'OPERATOR' ? 'receiving' : 'history',
      label: ctx.role === 'OPERATOR' ? 'Consultar contestação' : 'Ver histórico',
      tone: 'warning',
    };
  if (!view.caseId)
    return {
      title: view.positionVersion
        ? ['OPERATOR', 'ADVISOR'].includes(ctx.role)
          ? 'Comunicar o falecimento'
          : 'Aguardando comunicação do falecimento'
        : 'O primeiro passo é registrar a vontade',
      detail: view.positionVersion
        ? 'A comunicação inicia a análise, mas não libera patrimônio. O assessor ou operador pode registrá-la.'
        : 'O titular precisa definir os beneficiários e publicar suas instruções antes de abrir uma sucessão.',
      section: 'people',
      label:
        ['OPERATOR', 'ADVISOR'].includes(ctx.role) && view.positionVersion
          ? 'Comunicar evento'
          : 'Ver próximos passos',
      tone: 'neutral',
    };
  if (ctx.role === 'OPERATOR') {
    if (view.evidence?.some((e) => e.current && e.status === 'PENDING'))
      return {
        title: 'Há documentos para revisar',
        detail: 'Confira os dados e a integridade antes de aprovar ou rejeitar cada documento.',
        section: 'documents',
        label: 'Revisar documentos',
        tone: 'neutral',
      };
    if (!view.deathApproved)
      return {
        title: 'Aguardando o comprovante do falecimento',
        detail: 'O assessor precisa apresentar um comprovante válido antes das confirmações.',
        section: 'documents',
        label: 'Consultar documentos',
        tone: 'neutral',
      };
    if (view.claims?.some((c) => c.state === 'INVITED'))
      return {
        title: 'Localize os beneficiários',
        detail:
          'Envie convites individuais. Um contato desatualizado pode ser recuperado pela caixa fictícia.',
        section: 'people',
        label: 'Consultar beneficiários',
        tone: 'neutral',
      };
    if (!view.deathApproved || (view.confirmations ?? 0) < 2)
      return {
        title: 'Aguardando confirmação do evento',
        detail:
          'A comprovação e duas confirmações independentes reduzem o risco de uma comunicação indevida.',
        section: 'people',
        label: 'Consultar confirmações',
        tone: 'neutral',
      };
    if (view.claims?.some((c) => c.state === 'CLAIMED'))
      return {
        title: 'Aguardando identificação dos beneficiários',
        detail:
          'Cada beneficiário envia os próprios documentos. Você poderá revisá-los quando chegarem.',
        section: 'people',
        label: 'Acompanhar beneficiários',
        tone: 'neutral',
      };
    if (
      !view.claims?.length ||
      !view.claims.every((c) => view.opinions?.some((o) => o.current && o.claimId === c.id))
    )
      return {
        title: 'Analise as condições de recebimento',
        detail:
          'Emita os pareceres com base nos documentos revisados e nas regras fictícias de cada jurisdição.',
        section: 'review',
        label: 'Abrir análise do caso',
        tone: 'neutral',
      };
    return {
      title: 'Acompanhe os recebimentos',
      detail: 'Confira as solicitações liberadas e as etapas que ainda dependem de revisão.',
      section: 'receiving',
      label: 'Acompanhar recebimentos',
      tone: 'neutral',
    };
  }
  if (ctx.role === 'ADVISOR')
    return {
      title: view.deathApproved
        ? 'Comprovante do evento aprovado'
        : 'Apresente o comprovante do evento',
      detail: view.deathApproved
        ? 'Você pode acompanhar os documentos e os vínculos de representação.'
        : 'Envie uma certidão fictícia para que o operador possa revisá-la.',
      section: 'documents',
      label: 'Consultar documentos',
      tone: 'neutral',
    };
  if (ctx.role === 'GUARDIAN')
    return {
      title: view.ownAttestation
        ? 'Sua manifestação foi registrada'
        : view.deathApproved
          ? 'Confira e confirme o evento'
          : 'Aguardando revisão do comprovante',
      detail: view.ownAttestation
        ? 'Sua resposta pertence à revisão atual. Consulte a situação do processo.'
        : view.deathApproved
          ? 'Confirme somente se tiver conhecimento do falecimento. Se houver divergência, conteste.'
          : 'O operador precisa revisar a certidão antes que você possa confirmar.',
      section: 'people',
      label: 'Consultar confirmação',
      tone: 'neutral',
    };
  if (ctx.role === 'BENEFICIARY') {
    if (view.invitations?.length)
      return {
        title: 'Você recebeu um convite',
        detail:
          'Aceite o convite para iniciar sua identificação. Não é necessário pagar ou informar dados reais.',
        section: 'people',
        label: 'Abrir convite',
        tone: 'neutral',
      };
    if (!own || own.state === 'INVITED')
      return {
        title: 'Aguardando um convite',
        detail:
          'O cartório enviará uma comunicação individual quando a sua solicitação estiver disponível.',
        section: 'people',
        label: 'Consultar caixa de entrada',
        tone: 'neutral',
      };
    if (own.state === 'CLAIMED') {
      const required = [
        'IDENTITY',
        'DOCUMENT',
        ...(ownEvidence.some((e) => e.kind === 'RESIDENCE') ||
        ownOpinion?.decision.missingEvidence.includes('RESIDENCE')
          ? ['RESIDENCE']
          : []),
      ];
      const missing = required.some(
        (k) => !ownEvidence.some((e) => e.kind === k && ['APPROVED', 'PENDING'].includes(e.status)),
      );
      return missing
        ? {
            title: 'Confirme sua identidade',
            detail: 'Envie os comprovantes indicados. Não é preciso informar dados reais.',
            section: 'people',
            label: 'Enviar documentos',
            tone: 'neutral',
          }
        : {
            title: 'Seus documentos estão em análise',
            detail:
              'O cartório precisa conferir os comprovantes. Não envie novamente enquanto estiverem em análise.',
            section: 'documents',
            label: 'Acompanhar documentos',
            tone: 'neutral',
          };
    }
    if (!ownOpinion)
      return {
        title: 'Aguardando decisão do cartório',
        detail:
          'Sua identificação foi conferida. A instituição ainda precisa analisar as condições de recebimento.',
        section: 'review',
        label: 'Consultar decisão',
        tone: 'neutral',
      };
    if (ownOpinion.decision.outcome === 'DENIED')
      return {
        title: 'O recebimento está impedido',
        detail: 'A decisão explica as regras que impedem o recebimento neste cenário.',
        section: 'review',
        label: 'Entender o motivo',
        tone: 'warning',
      };
    if (ownOpinion.decision.outcome !== 'ELIGIBLE')
      return {
        title: 'Ainda há condições a cumprir',
        detail: 'Consulte o parecer para entender as pendências.',
        section: 'review',
        label: 'Ver pendências',
        tone: 'neutral',
      };
    if (ownOpinion.decision.requiredDestination === 'SUPERVISED')
      return {
        title: 'Recebimento protegido',
        detail:
          'O representante autorizado acompanha o recebimento em conta supervisionada. O patrimônio continua sendo seu.',
        section: 'review',
        label: 'Consultar decisão',
        tone: 'neutral',
      };
    if (!ownRow?.closesAt)
      return {
        title: 'Aguardando início do prazo de segurança',
        detail: 'O cartório precisa iniciar o prazo antes de você escolher como receber.',
        section: 'receiving',
        label: 'Acompanhar recebimento',
        tone: 'neutral',
      };
    return {
      title: ownRow.choice ? 'Acompanhe seu recebimento' : 'Escolha como receber',
      detail: ownRow.choice
        ? 'Acompanhe o prazo e as autorizações. Você só confirma o recebimento quando a proposta estiver liberada.'
        : 'Você pode manter o investimento ou resgatar o valor, conforme as opções disponíveis.',
      section: 'receiving',
      label: ownRow.choice ? 'Consultar recebimento' : 'Escolher forma de recebimento',
      tone: 'neutral',
    };
  }
  if (ctx.role === 'REPRESENTATIVE')
    return {
      title: 'Acompanhe o recebimento supervisionado',
      detail:
        'A representação precisa estar comprovada. O patrimônio pertence ao beneficiário, não ao representante.',
      section: 'people',
      label: 'Consultar representação',
      tone: 'neutral',
    };
  if (ctx.role === 'FINANCIAL_AUTHORIZER')
    return {
      title: 'Confira as propostas de recebimento',
      detail:
        'Revise valores, destino e condições. A autorização independente não executa a movimentação.',
      section: 'receiving',
      label: 'Revisar propostas',
      tone: 'neutral',
    };
  return {
    title: 'Acompanhe as decisões do processo',
    detail:
      'O registro do titular permanece preservado. Você pode consultar as decisões, documentos e comprovantes disponíveis.',
    section: 'review',
    label: 'Ver decisões do caso',
    tone: 'neutral',
  };
}

export default function ProcessOverview({
  ctx,
  view,
  open,
  name,
  hideNext = false,
}: {
  ctx: Context;
  view: View;
  open: (s: Section) => void;
  name: (id: string) => string;
  hideNext?: boolean;
}) {
  const next = nextAction(ctx, view);
  const rows = view.settlement?.claims ?? [];
  const money = (c: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(c / 100);
  const people = view.claims ?? [];
  const currentEvidence = (view.evidence ?? []).filter((e) => e.current);
  const docCount = (status: string) => currentEvidence.filter((e) => e.status === status).length;
  const approved = docCount('APPROVED');
  const pending = docCount('PENDING');
  const rejected = docCount('REJECTED');
  const settledCount = people.filter((c) => c.state === 'SETTLED').length;
  const allAnalyzed =
    view.opinions && people.length > 0
      ? people.every((c) => view.opinions?.some((o) => o.current && o.claimId === c.id))
      : undefined;
  const steps = [
    { label: 'Vontade', done: view.positionVersion > 0 },
    { label: 'Falecimento', done: view.deathApproved },
    {
      label: 'Confirmações',
      done: view.confirmations === undefined ? undefined : view.confirmations >= 2,
    },
    { label: 'Análise', done: allAnalyzed },
    {
      label: 'Recebimento',
      done:
        ctx.role === 'GUARDIAN'
          ? undefined
          : ['BENEFICIARY', 'REPRESENTATIVE'].includes(ctx.role)
            ? people.length
              ? people.every((c) => c.state === 'SETTLED')
              : undefined
            : view.state === 'SETTLED',
    },
  ].filter((s) => s.done !== undefined);
  const currentStep = steps.findIndex((x) => !x.done);
  return (
    <>
      {!hideNext && (
        <section className={'process-focus ' + next.tone}>
          <div className="process-focus-icon" aria-hidden="true">
            <Icon
              name={next.tone === 'success' ? 'check' : next.tone === 'warning' ? 'alert' : 'arrow'}
              size={24}
            />
          </div>
          <div>
            <p className="process-kicker">
              {next.tone === 'success'
                ? 'SITUAÇÃO CONFIRMADA'
                : next.tone === 'warning'
                  ? 'PRECISA DE ATENÇÃO'
                  : 'PRÓXIMO PASSO'}
            </p>
            <h2>{next.title}</h2>
            <p>{next.detail}</p>
            {!view.positionVersion && ctx.role === 'HOLDER' ? (
              <a className="product-primary" href="/?view=registry">
                Registrar vontade
              </a>
            ) : (
              next.section && (
                <button className="primary" onClick={() => open(next.section!)}>
                  {next.label} <Icon name="arrow" size={18} />
                </button>
              )
            )}
          </div>
        </section>
      )}
      {view.caseId && (
        <>
          <div className="kpi-grid">
            <Kpi
              label="Situação"
              tone={view.contests || view.state === 'ON_HOLD' ? 'amber' : 'mint'}
              visual={<Icon name="layers" />}
              value={labels[view.state] ?? 'Em andamento'}
              hint={view.contests ? 'Há contestação em aberto.' : 'Estado atual do processo.'}
            />
            {view.confirmations !== undefined && (
              <Kpi
                label="Confirmações"
                tone={view.confirmations >= 2 ? 'mint' : 'amber'}
                visual={
                  <Ring
                    value={view.confirmations}
                    max={3}
                    tone={view.confirmations >= 2 ? 'mint' : 'amber'}
                    size={52}
                    stroke={10}
                    label={view.confirmations + ' de 3 pessoas de confiança confirmaram'}
                  />
                }
                value={view.confirmations + ' de 3'}
                hint="Duas confirmações independentes são necessárias."
              />
            )}
            {people.length > 0 && (
              <Kpi
                label="Beneficiários"
                visual={<Icon name="users" />}
                value={settledCount + ' de ' + people.length}
                hint="Recebimentos concluídos."
              />
            )}
            {view.evidence !== undefined && (
              <Kpi
                label="Documentos"
                tone="neutral"
                visual={<Icon name="file" />}
                value={currentEvidence.length}
                hint={
                  approved +
                  (approved === 1 ? ' aprovado' : ' aprovados') +
                  ' · ' +
                  pending +
                  ' em análise · ' +
                  rejected +
                  (rejected === 1 ? ' rejeitado' : ' rejeitados')
                }
              >
                <SegmentBar
                  label={
                    approved +
                    ' documentos aprovados, ' +
                    pending +
                    ' em análise, ' +
                    rejected +
                    ' rejeitados'
                  }
                  slices={[
                    { label: 'Aprovados', value: approved, color: '#34D399' },
                    { label: 'Em análise', value: pending, color: '#F59E0B' },
                    { label: 'Rejeitados', value: rejected, color: '#F87171' },
                  ]}
                />
              </Kpi>
            )}
          </div>
          <section className="panel">
            <h2>
              {['HOLDER', 'OPERATOR', 'ADVISOR'].includes(ctx.role)
                ? 'Andamento do processo'
                : 'Etapas visíveis neste perfil'}
            </h2>
            <ol className="stepper" aria-label="Andamento do processo">
              {steps.map((x, i) => (
                <li
                  key={x.label}
                  className={x.done ? 'done' : i === currentStep ? 'current' : ''}
                  aria-current={i === currentStep ? 'step' : undefined}
                >
                  <span className="step-dot" aria-hidden="true">
                    {x.done ? <Icon name="check" size={16} strokeWidth={2.6} /> : i + 1}
                  </span>
                  {x.label}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {rows.some((r) => r.receipt) && (
        <section className="process-section">
          <div className="process-section-heading">
            <h2>O que foi recebido</h2>
            <p>Resultados das operações registradas no sistema.</p>
          </div>
          <div className="process-result-grid">
            {rows
              .filter((r) => r.receipt)
              .map((r) => (
                <article className="process-result" key={r.claimId}>
                  <span className="process-status good">Concluído</span>
                  <h3>{name(r.beneficiaryId)}</h3>
                  <p>
                    {r.receipt!.action === 'PORTABILITY'
                      ? 'Investimento mantido'
                      : 'Valor recebido em dinheiro'}
                  </p>
                  <strong>
                    {r.receipt!.action === 'PORTABILITY'
                      ? r.receipt!.units.toLocaleString('pt-BR') + ' cotas'
                      : money(r.receipt!.netCents)}
                  </strong>
                  {r.receipt!.action === 'REDEMPTION' && (
                    <small>Desconto de {money(r.receipt!.feeCents)} já aplicado.</small>
                  )}
                  <button className="process-link" onClick={() => open('receiving')}>
                    Ver detalhes do recebimento →
                  </button>
                </article>
              ))}
          </div>
        </section>
      )}
      {people.length > 0 && ['HOLDER', 'OPERATOR', 'ADVISOR'].includes(ctx.role) && (
        <section className="process-section">
          <div className="process-section-heading">
            <h2>
              {['BENEFICIARY', 'REPRESENTATIVE'].includes(ctx.role)
                ? 'Sua solicitação'
                : 'Pessoas envolvidas'}
            </h2>
            <p>Somente informações disponíveis para este perfil.</p>
          </div>
          {people.map((c) => (
            <div className="process-person" key={c.id}>
              <span className="process-person-icon" aria-hidden="true">
                {name(c.beneficiaryId)
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </span>
              <div>
                <strong>{name(c.beneficiaryId)}</strong>
                <p>
                  {c.state === 'SETTLED'
                    ? 'Recebimento concluído'
                    : (labels[c.state] ?? 'Em acompanhamento')}
                </p>
              </div>
            </div>
          ))}
        </section>
      )}
      {view.caseId && (
        <details className="process-section process-progress">
          <summary>Ver todas as etapas do processo</summary>
          <div className="process-section-heading">
            <h2>Etapas do processo</h2>
            <p>O sistema só libera o recebimento quando as condições exigidas são atendidas.</p>
          </div>
          <ol className="process-timeline">
            <li>
              <span className="timeline-dot done">✓</span>
              <div>
                <strong>Vontade registrada</strong>
                <p>Instrução preservada no histórico.</p>
              </div>
            </li>
            <li>
              <span className={'timeline-dot ' + (view.deathApproved ? 'done' : '')}>
                {view.deathApproved ? '✓' : '2'}
              </span>
              <div>
                <strong>Comprovante do falecimento</strong>
                <p>
                  {view.deathApproved
                    ? 'Documento revisado e aprovado.'
                    : 'Aguardando revisão do documento.'}
                </p>
              </div>
            </li>
            <li>
              <span className={'timeline-dot ' + ((view.confirmations ?? 0) >= 2 ? 'done' : '')}>
                {(view.confirmations ?? 0) >= 2 ? '✓' : '3'}
              </span>
              <div>
                <strong>Confirmações de confiança</strong>
                <p>
                  {view.confirmations === undefined
                    ? 'Consulte as confirmações disponíveis.'
                    : view.confirmations +
                      ' de 3 pessoas confirmaram. São necessárias pelo menos duas.'}
                </p>
              </div>
            </li>
            <li>
              <span
                className={'timeline-dot ' + (view.opinions?.some((o) => o.current) ? 'done' : '')}
              >
                {view.opinions?.some((o) => o.current) ? '✓' : '4'}
              </span>
              <div>
                <strong>Análise das condições</strong>
                <p>
                  {view.opinions?.some((o) => o.current)
                    ? 'Há decisões disponíveis para este perfil.'
                    : 'Consulte as decisões quando estiverem disponíveis.'}
                </p>
              </div>
            </li>
            <li>
              <span className={'timeline-dot ' + (view.state === 'SETTLED' ? 'done' : '')}>
                {view.state === 'SETTLED' ? '✓' : '5'}
              </span>
              <div>
                <strong>Recebimento</strong>
                <p>
                  {view.state === 'SETTLED'
                    ? 'Processo concluído.'
                    : view.contests
                      ? 'Movimentações pendentes bloqueadas.'
                      : 'Aguardando condições e autorizações.'}
                </p>
              </div>
            </li>
          </ol>
        </details>
      )}
    </>
  );
}
