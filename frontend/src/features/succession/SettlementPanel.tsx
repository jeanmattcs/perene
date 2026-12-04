import React, { useEffect, useRef, useState } from 'react';
type Quote = {
  id: string;
  action: string;
  units: number;
  grossCents: number;
  feeCents: number;
  netCents: number;
  expiresAt: string;
  authorized?: boolean;
  destinationActorId?: string;
  destinationKind?: string;
  destinationId?: string;
  priceVersion?: number;
  termsCode?: string;
  termsVersion?: number;
};
type Row = {
  claimId: string;
  beneficiaryId: string;
  state: string;
  closesAt: string | null;
  choice: string | null;
  approvalExpires: string | null;
  receipt: {
    id: string;
    action: string;
    units: number;
    grossCents: number;
    feeCents: number;
    netCents: number;
    destinationKind?: string;
  } | null;
};
export type Settlement = {
  now: string;
  revoked: boolean;
  contests: number;
  claims: Row[];
  balances: { account: string; asset: string; balance: number }[];
};
type Opinion = {
  id: string;
  claimId: string;
  beneficiaryId: string;
  current: boolean;
  decision: {
    outcome: string;
    requiredDestination: string;
    allowedActions: string[];
    contestDays: number;
  };
};
type Props = {
  data: Settlement;
  casePath: string;
  role: string;
  actorId: string;
  opinions: Opinion[];
  busy: boolean;
  name: (id: string) => string;
  action: (path: string, body: unknown, success: string) => Promise<void>;
  request: <T>(path: string, body?: unknown, signal?: AbortSignal) => Promise<T>;
  refresh: () => Promise<void>;
  chooseAuthorizer?: () => void;
};
const money = (c: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(c / 100);
const date = (s: string) => new Date(s).toLocaleString('pt-BR', { timeZone: 'UTC' }) + ' UTC';
const title = (action: string) => (action === 'PORTABILITY' ? 'Portabilidade' : 'Resgate');
export default function SettlementPanel({
  data,
  casePath,
  role,
  actorId,
  opinions,
  busy,
  name,
  action,
  request,
  refresh,
  chooseAuthorizer,
}: Props) {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({}),
    [error, setError] = useState(''),
    [localBusy, setLocalBusy] = useState(false);
  const keys = useRef<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    if (role !== 'BENEFICIARY' && role !== 'FINANCIAL_AUTHORIZER' && role !== 'REPRESENTATIVE')
      return;
    const rows = data.claims.filter(
      (row) =>
        row.state === 'VERIFIED' &&
        row.approvalExpires &&
        Date.parse(row.approvalExpires) > Date.parse(data.now) &&
        !data.revoked &&
        !data.contests,
    );
    setQuotes({});
    Promise.all(
      rows.map(async (row) => ({
        id: row.claimId,
        quote: (
          await request<{ quote: Quote | null }>(
            '/claims/' + row.claimId + '/quotes/current',
            undefined,
            abort.signal,
          )
        ).quote,
      })),
    )
      .then((items) => {
        if (active)
          setQuotes(Object.fromEntries(items.filter((x) => x.quote).map((x) => [x.id, x.quote!])));
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [data, role]);
  const disabled = busy || localBusy;
  const operator = role === 'OPERATOR';
  const done = data.claims.length > 0 && data.claims.every((c) => c.state === 'SETTLED');
  const blocked = data.revoked || data.contests > 0;
  const allowed = (row: Row) =>
    opinions.find(
      (o) =>
        o.claimId === row.claimId &&
        o.current &&
        o.decision.outcome === 'ELIGIBLE' &&
        ['DIRECT', 'SUPERVISED'].includes(o.decision.requiredDestination),
    );
  const run = async (f: () => Promise<void>) => {
    setLocalBusy(true);
    setError('');
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Operação não concluída.');
    } finally {
      setLocalBusy(false);
    }
  };
  const getQuote = (cl: string) =>
    void run(async () => {
      const q = await request<Quote>('/claims/' + cl + '/quotes', {});
      setQuotes((x) => ({ ...x, [cl]: { ...q, authorized: false } }));
      await refresh();
    });
  const execute = (cl: string, quote: Quote) =>
    void run(async () => {
      if (!quote.authorized) return;
      const key = keys.current[quote.id] ?? (keys.current[quote.id] = crypto.randomUUID());
      await request('/claims/' + cl + '/execute', { quoteId: quote.id, idempotencyKey: key });
      setQuotes({});
      await refresh();
    });
  return (
    <section className="settlement" id="financial">
      <h3>Situação das operações</h3>
      {data.revoked ? (
        <p className="error">
          Instrução revogada. Operações já concluídas permanecem no histórico.
        </p>
      ) : data.contests > 0 ? (
        <p className="error">
          Caso bloqueado por contestação. Nenhuma saída pendente pode ser executada. A instituição
          precisa analisar a divergência; depois serão necessárias novas confirmações e decisões.
        </p>
      ) : null}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {operator && !data.revoked && !done && (
        <div className="action-group">
          {!blocked && (
            <>
              <button
                disabled={disabled}
                onClick={() =>
                  void action(
                    '/demo/clock',
                    { step: 'NEXT_WINDOW' },
                    'Relógio avançado até o próximo prazo.',
                  )
                }
              >
                Avançar até próximo prazo
              </button>
              <p className="service-caption">
                Recurso da demonstração: avançar o relógio pode expirar revisões e cotações
                anteriores. Conclua um recebimento autorizado antes de avançar outro prazo.
              </p>
              <details>
                <summary>Testar passagem de tempo</summary>
                <button
                  disabled={disabled}
                  onClick={() =>
                    void action(
                      '/demo/clock',
                      { step: 'FIVE_MINUTES' },
                      'Relógio avançado cinco minutos.',
                    )
                  }
                >
                  Avançar 5 minutos
                </button>
              </details>
            </>
          )}
          {data.contests > 0 && (
            <button
              disabled={disabled}
              onClick={() =>
                void action(
                  casePath + '/resolve',
                  { fixture: 'VALID_RESOLUTION_FIXTURE' },
                  'Contestação resolvida. Novas confirmações e parecer necessários.',
                )
              }
            >
              Resolver com prova fictícia
            </button>
          )}
        </div>
      )}
      {data.claims.map((row) => {
        const o = allowed(row);
        const currentOpinion = opinions.find((x) => x.claimId === row.claimId && x.current);
        const quote = quotes[row.claimId];
        const closed = !!row.closesAt && Date.parse(row.closesAt) <= Date.parse(data.now);
        const approved =
          !!row.approvalExpires && Date.parse(row.approvalExpires) > Date.parse(data.now);
        const approvalExpired = !!row.approvalExpires && !approved;
        return (
          <div className="history" key={row.claimId}>
            <strong>{name(row.beneficiaryId)}</strong>
            {row.receipt ? (
              <div className="settlement-receipt">
                <b className="receipt-status">Recebimento concluído</b>
                <h4>Comprovante de {title(row.receipt.action)}</h4>
                <p className="financial-amount">
                  {row.receipt.action === 'REDEMPTION'
                    ? money(row.receipt.netCents)
                    : row.receipt.units.toLocaleString('pt-BR') + ' cotas'}
                </p>
                <p>
                  {row.receipt.action === 'REDEMPTION'
                    ? 'Valor líquido registrado na operação simulada.'
                    : 'Cotas mantidas no investimento, sem crédito em dinheiro.'}
                </p>
                {row.receipt.action === 'REDEMPTION' && (
                  <>
                    <dl className="financial-breakdown">
                      <div>
                        <dt>Valor bruto</dt>
                        <dd>{money(row.receipt.grossCents)}</dd>
                      </div>
                      <div>
                        <dt>Desconto</dt>
                        <dd>{money(row.receipt.feeCents)}</dd>
                      </div>
                      <div>
                        <dt>Cotas resgatadas</dt>
                        <dd>{row.receipt.units.toLocaleString('pt-BR')}</dd>
                      </div>
                    </dl>
                  </>
                )}
                {row.receipt.destinationKind === 'SUPERVISED' && (
                  <p>
                    Destino: conta supervisionada do beneficiário. Nenhum crédito pessoal ao
                    representante.
                  </p>
                )}
                <details>
                  <summary>Como o recebimento foi conferido</summary>
                  <p>
                    Origem: reserva patrimonial do caso. Destino:{' '}
                    {row.receipt.destinationKind === 'SUPERVISED'
                      ? 'conta supervisionada em nome do beneficiário'
                      : 'beneficiário verificado'}
                    . A operação concluída registra cotação, autorização independente e lançamentos
                    conciliados no mesmo commit.
                  </p>
                  {row.receipt.action === 'REDEMPTION' && (
                    <p>
                      {money(row.receipt.grossCents)} − {money(row.receipt.feeCents)} ={' '}
                      {money(row.receipt.netCents)} (valores simulados).
                    </p>
                  )}
                  <p>Referência da operação:</p>
                  <small className="break-value">{row.receipt.id}</small>
                </details>
              </div>
            ) : (
              <>
                {(role === 'BENEFICIARY' ||
                  role === 'FINANCIAL_AUTHORIZER' ||
                  role === 'REPRESENTATIVE') &&
                  quote &&
                  !blocked && (
                    <div className="panel settlement-quote">
                      <h4>
                        {role === 'FINANCIAL_AUTHORIZER'
                          ? 'Revisar cotação de '
                          : 'Sua cotação de '}
                        {title(quote.action)}
                      </h4>
                      <p className="financial-label">
                        {quote.action === 'REDEMPTION'
                          ? 'Valor líquido previsto'
                          : 'Cotas a manter no investimento'}
                      </p>
                      <p className="financial-amount">
                        {quote.action === 'REDEMPTION'
                          ? money(quote.netCents)
                          : quote.units.toLocaleString('pt-BR') + ' cotas'}
                      </p>
                      {quote.action === 'REDEMPTION' ? (
                        <>
                          <dl className="financial-breakdown">
                            <div>
                              <dt>Valor bruto</dt>
                              <dd>{money(quote.grossCents)}</dd>
                            </div>
                            <div>
                              <dt>Desconto previsto</dt>
                              <dd>{money(quote.feeCents)}</dd>
                            </div>
                            <div>
                              <dt>Cotas a resgatar</dt>
                              <dd>{quote.units.toLocaleString('pt-BR')}</dd>
                            </div>
                          </dl>
                        </>
                      ) : (
                        <p>Não haverá crédito em dinheiro.</p>
                      )}
                      <p>
                        Destino: {name(row.beneficiaryId)} ·{' '}
                        {quote.destinationKind === 'SUPERVISED'
                          ? 'conta supervisionada fictícia'
                          : 'conta fictícia'}
                      </p>
                      {quote.destinationKind === 'SUPERVISED' && (
                        <p className="value-protection">
                          <strong>
                            O patrimônio continua pertencendo a {name(row.beneficiaryId)}.
                          </strong>{' '}
                          O representante atua em seu nome; não recebe o valor em conta pessoal. A
                          autorização independente permanece obrigatória.
                        </p>
                      )}
                      <small>
                        Válida até {date(quote.expiresAt)}. Após o prazo, solicite uma nova
                        proposta.
                      </small>
                      <details>
                        <summary>Versões das condições</summary>Preço v{quote.priceVersion ?? '—'} ·
                        condições v{quote.termsVersion ?? '—'}
                      </details>
                      <p
                        role="status"
                        className={
                          quote.authorized
                            ? 'financial-state authorized'
                            : 'financial-state pending'
                        }
                      >
                        {quote.authorized
                          ? 'Autorização financeira registrada.'
                          : 'Aguardando autorização financeira independente: outra pessoa precisa conferir valores, condições e destino.'}
                      </p>
                      {role === 'FINANCIAL_AUTHORIZER' && !quote.authorized && (
                        <button
                          className="primary"
                          disabled={disabled || Date.parse(quote.expiresAt) <= Date.parse(data.now)}
                          onClick={() =>
                            void action(
                              '/quotes/' + quote.id + '/authorize',
                              {},
                              'Autorização financeira registrada.',
                            )
                          }
                        >
                          Autorizar esta cotação
                        </button>
                      )}
                      {(role === 'BENEFICIARY' || role === 'REPRESENTATIVE') &&
                        !quote.authorized &&
                        chooseAuthorizer && (
                          <div className="financial-handoff">
                            <p>
                              Na demonstração, você pode assumir o papel do autorizador para
                              conferir esta proposta.
                            </p>
                            <button
                              type="button"
                              disabled={
                                disabled || Date.parse(quote.expiresAt) <= Date.parse(data.now)
                              }
                              onClick={chooseAuthorizer}
                            >
                              Escolher autorizador financeiro
                            </button>
                          </div>
                        )}
                      {(role === 'BENEFICIARY' || role === 'REPRESENTATIVE') && (
                        <button
                          className="primary"
                          disabled={
                            disabled ||
                            !quote.authorized ||
                            Date.parse(quote.expiresAt) <= Date.parse(data.now)
                          }
                          onClick={() => execute(row.claimId, quote)}
                        >
                          Confirmar recebimento simulado
                        </button>
                      )}
                    </div>
                  )}
                {o && !blocked && (
                  <>
                    <small>
                      {row.closesAt ? 'Prazo: ' + date(row.closesAt) : 'Janela ainda não iniciada'}{' '}
                      · {closed ? 'Prazo concluído' : 'Aguardando prazo'}
                    </small>
                    <small>
                      {row.choice
                        ? 'Saída escolhida: ' + title(row.choice)
                        : 'Nenhuma saída escolhida'}{' '}
                      ·{' '}
                      {approved
                        ? 'Revisão documental e institucional registrada'
                        : approvalExpired
                          ? 'Revisão institucional expirada'
                          : 'Revisão institucional pendente'}
                    </small>
                  </>
                )}
                {blocked ? (
                  <p>
                    As movimentações pendentes estão bloqueadas. Consulte a situação do processo.
                  </p>
                ) : (
                  !o && (
                    <p>
                      {currentOpinion
                        ? 'O parecer vigente não libera este recebimento. Consulte seus fundamentos e as condições que faltam.'
                        : 'Ainda não há parecer vigente. A instituição precisa concluir a análise antes de liberar o recebimento.'}
                    </p>
                  )
                )}
                {o && !blocked && !row.closesAt && (
                  <p>
                    Aguardando abertura do prazo de contestação, que permite identificar
                    divergências antes de movimentar o patrimônio.
                  </p>
                )}
                {o && !blocked && row.closesAt && !closed && (
                  <p>
                    O prazo de contestação está em andamento. Movimentações aguardam sua conclusão.
                  </p>
                )}
                {o && !blocked && closed && row.choice && !approved && (
                  <p>
                    {approvalExpired
                      ? 'A validade da revisão terminou. A instituição precisa revisar novamente antes de emitir uma cotação.'
                      : 'A instituição precisa conferir as condições atuais antes da cotação.'}
                  </p>
                )}
                {operator && o && !blocked && (
                  <div className="action-group">
                    {!row.closesAt && (
                      <button
                        disabled={disabled}
                        onClick={() =>
                          void action(
                            casePath + '/windows',
                            { claimId: row.claimId, opinionId: o.id },
                            'Janela iniciada.',
                          )
                        }
                      >
                        Iniciar prazo de contestação ({o.decision.contestDays} dias)
                      </button>
                    )}
                    {closed && row.choice && !approved && (
                      <button
                        disabled={disabled}
                        onClick={() =>
                          void action(
                            '/claims/' + row.claimId + '/approve',
                            {},
                            'Revisão institucional registrada.',
                          )
                        }
                      >
                        Concluir revisão institucional
                      </button>
                    )}
                  </div>
                )}
                {o &&
                  ((role === 'BENEFICIARY' &&
                    row.beneficiaryId === actorId &&
                    o.decision.requiredDestination === 'DIRECT') ||
                    (role === 'REPRESENTATIVE' &&
                      o.decision.requiredDestination === 'SUPERVISED')) &&
                  !blocked &&
                  row.closesAt && (
                    <div className="action-group">
                      {!row.choice ? (
                        o.decision.allowedActions.map((a) => (
                          <button
                            disabled={disabled}
                            key={a}
                            onClick={() => {
                              setQuotes({});
                              void action(
                                '/claims/' + row.claimId + '/choice',
                                { action: a },
                                'Escolha registrada.',
                              );
                            }}
                          >
                            {title(a)}
                          </button>
                        ))
                      ) : (
                        <details>
                          <summary>Alterar forma de recebimento</summary>
                          <p>
                            Uma nova escolha exige revisão para que a autorização corresponda à
                            modalidade atual.
                          </p>
                          {o.decision.allowedActions
                            .filter((a) => a !== row.choice)
                            .map((a) => (
                              <button
                                key={a}
                                disabled={disabled}
                                onClick={() => {
                                  setQuotes({});
                                  void action(
                                    '/claims/' + row.claimId + '/choice',
                                    { action: a },
                                    'Escolha registrada.',
                                  );
                                }}
                              >
                                {title(a)}
                              </button>
                            ))}
                        </details>
                      )}
                      {row.choice && closed && approved && !quote && (
                        <button disabled={disabled} onClick={() => getQuote(row.claimId)}>
                          Solicitar cotação
                        </button>
                      )}
                    </div>
                  )}
              </>
            )}
          </div>
        );
      })}
      {(role === 'OPERATOR' || role === 'HOLDER') && data.balances.length > 0 && (
        <details>
          <summary>Conciliação de contas fictícias</summary>
          {data.balances.map((x) => (
            <div className="history-row" key={x.account + x.asset}>
              <span>
                {x.account.startsWith('SUPERVISED:')
                  ? 'Conta supervisionada'
                  : x.account.startsWith('BENEFICIARY:')
                    ? name(x.account.slice(12))
                    : x.account === 'HOLDER'
                      ? 'Titular'
                      : x.account === 'RESERVE'
                        ? 'Reserva de caixa'
                        : x.account === 'REDEEMED'
                          ? 'Cotas resgatadas'
                          : 'Penalidades'}
              </span>
              <b>
                {x.asset === 'UNITS'
                  ? x.balance.toLocaleString('pt-BR') + ' cotas'
                  : money(x.balance)}
              </b>
            </div>
          ))}
        </details>
      )}
      {!data.revoked &&
        !done &&
        (role === 'HOLDER' || role === 'BENEFICIARY' || role === 'GUARDIAN') && (
          <details className="settlement-options">
            <summary>Contestar ou revisar a instrução</summary>
            <button
              disabled={disabled}
              onClick={() =>
                void action(
                  casePath + '/disputes',
                  { reason: 'BENEFICIARY_CONFLICT' },
                  'Contestação aberta.',
                )
              }
            >
              Abrir contestação
            </button>
            {role === 'HOLDER' && (
              <button
                disabled={disabled}
                onClick={() => {
                  if (
                    window.confirm(
                      'Revogar a instrução? Operações concluídas não serão revertidas.',
                    )
                  )
                    void action(casePath + '/revoke', {}, 'Instrução revogada.');
                }}
              >
                Revogar instrução
              </button>
            )}
          </details>
        )}
      <details>
        <summary>Data simulada e prazos</summary>
        <p>
          Data da demonstração: <b>{date(data.now)}</b>. Não representa tempo real.
        </p>
      </details>
    </section>
  );
}
