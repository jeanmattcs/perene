import type { Context, View } from './types';
import { labels } from './labels';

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
        ? 'Aguardando comunicação do falecimento'
        : 'O primeiro passo é registrar a vontade',
      detail: view.positionVersion
        ? 'O assessor ou operador pode abrir o processo com a comunicação fictícia do falecimento.'
        : 'O titular precisa definir os beneficiários e publicar suas instruções antes de abrir uma sucessão.',
      section: 'people',
      label: 'Ver próximos passos',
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
          'O documento precisa ser aprovado e duas pessoas de confiança devem confirmar o evento.',
        section: 'people',
        label: 'Consultar confirmações',
        tone: 'neutral',
      };
    if (!view.opinions?.some((o) => o.current))
      return {
        title: 'Analise as condições de recebimento',
        detail:
          'Emita os pareceres com base nos documentos revisados e nas regras fictícias de cada jurisdição.',
        section: 'review',
        label: 'Abrir análise do caso',
        tone: 'neutral',
      };
    return {
      title: 'Confira o que cada pessoa pode receber',
      detail: 'Consulte os pareceres e acompanhe as etapas de recebimento e os impedimentos.',
      section: 'review',
      label: 'Ver decisões',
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
      title: view.deathApproved
        ? 'Confira e confirme o evento'
        : 'Aguardando revisão do comprovante',
      detail: view.deathApproved
        ? 'Confirme somente se concordar com o evento comunicado. Se houver dúvida, você pode contestar.'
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
    if (own.state === 'CLAIMED')
      return {
        title: 'Precisamos conferir sua identidade',
        detail:
          'Apresente os documentos fictícios. O operador vai revisar antes de liberar as próximas etapas.',
        section: 'people',
        label: 'Enviar documentos',
        tone: 'neutral',
      };
    return {
      title: 'Sua identidade foi verificada',
      detail:
        'Confira se há uma decisão sobre o recebimento. Se houver um impedimento, a análise explica o motivo.',
      section: 'receiving',
      label: 'Consultar recebimento',
      tone: 'success',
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
}: {
  ctx: Context;
  view: View;
  open: (s: Section) => void;
  name: (id: string) => string;
}) {
  const next = nextAction(ctx, view);
  const rows = view.settlement?.claims ?? [];
  const money = (c: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(c / 100);
  const people = view.claims ?? [];
  return (
    <>
      <section className={'process-focus ' + next.tone}>
        <div className="process-focus-icon" aria-hidden="true">
          {next.tone === 'success' ? '✓' : next.tone === 'warning' ? '!' : '→'}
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
          {next.section && (
            <button className="primary" onClick={() => open(next.section!)}>
              {next.label} <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </section>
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
      {people.length > 0 && (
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
        <section className="process-section">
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
        </section>
      )}
    </>
  );
}
