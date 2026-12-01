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
      <details>
        <summary>Data simulada e prazos</summary>
        <p>
          Data da demonstração: <b>{date(data.now)}</b>. Não representa tempo real.
        </p>
      </details>
      {data.revoked ? (
        <p className="alert alert-error">
          Instrução revogada. Operações já concluídas permanecem no histórico.
        </p>
      ) : data.contests > 0 ? (
        <p className="alert alert-error">
          Caso bloqueado por contestação. Nenhuma saída pendente pode ser executada.
        </p>
      ) : null}
      {error && (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      )}
      {operator && !data.revoked && !done && (
        <div className="action-group">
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
      {!data.revoked &&
        !done &&
        (role === 'HOLDER' || role === 'BENEFICIARY' || role === 'GUARDIAN') && (
          <div className="action-group">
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
          </div>
        )}
      {data.claims.map((row) => {
        const o = allowed(row);
        const quote = quotes[row.claimId];
        const closed = !!row.closesAt && Date.parse(row.closesAt) <= Date.parse(data.now);
        const approved =
          !!row.approvalExpires && Date.parse(row.approvalExpires) > Date.parse(data.now);
        return (
          <div className="history" key={row.claimId}>
            <strong>{name(row.beneficiaryId)}</strong>
            {row.receipt ? (
              <div className="alert alert-success">
                <b>Comprovante de {title(row.receipt.action)}</b>
                <p>{row.receipt.units.toLocaleString('pt-BR')} cotas</p>
                {row.receipt.action === 'REDEMPTION' && (
                  <>
                    <p>Bruto: {money(row.receipt.grossCents)}</p>
                    <p>Penalidade: {money(row.receipt.feeCents)}</p>
                    <p>Líquido: {money(row.receipt.netCents)}</p>
                  </>
                )}
                {row.receipt.destinationKind === 'SUPERVISED' && (
                  <p>
                    Destino: conta supervisionada do beneficiário. Nenhum crédito pessoal ao
                    representante.
                  </p>
                )}
                <details>
                  <summary>Referência da operação</summary>
                  <small className="break-value">{row.receipt.id}</small>
                </details>
              </div>
            ) : (
              <>
                <small>
                  {row.closesAt ? 'Prazo: ' + date(row.closesAt) : 'Janela ainda não iniciada'} ·{' '}
                  {closed ? 'Prazo concluído' : 'Aguardando prazo'}
                </small>
                <small>
                  {row.choice ? 'Saída escolhida: ' + title(row.choice) : 'Nenhuma saída escolhida'}{' '}
                  ·{' '}
                  {approved
                    ? 'Revisão documental e institucional registrada'
                    : 'Sem revisão institucional vigente'}
                </small>
                {!o && (
                  <p>O recebimento ainda não está liberado. Consulte a decisão do cartório.</p>
                )}
                {o && !blocked && !row.closesAt && (
                  <p>Aguardando o início do prazo de segurança.</p>
                )}
                {o && !blocked && row.closesAt && !closed && (
                  <p>O prazo de segurança está em andamento.</p>
                )}
                {o && !blocked && closed && row.choice && !approved && (
                  <p>Aguardando revisão da instituição.</p>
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
                        Iniciar janela de {o.decision.contestDays} dias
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
                          <p>Uma nova escolha exige revisão.</p>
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
                {(role === 'BENEFICIARY' ||
                  role === 'FINANCIAL_AUTHORIZER' ||
                  role === 'REPRESENTATIVE') &&
                  quote &&
                  !blocked && (
                    <div className="panel">
                      <h4>
                        {role === 'FINANCIAL_AUTHORIZER'
                          ? 'Revisar cotação de '
                          : 'Sua cotação de '}
                        {title(quote.action)}
                      </h4>
                      <p>{quote.units.toLocaleString('pt-BR')} cotas</p>
                      {quote.action === 'REDEMPTION' ? (
                        <>
                          <p>Bruto: {money(quote.grossCents)}</p>
                          <p>Penalidade: {money(quote.feeCents)}</p>
                          <p>Líquido: {money(quote.netCents)}</p>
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
                      <small>
                        Válida até {date(quote.expiresAt)} · preço v{quote.priceVersion ?? '—'} ·
                        condições v{quote.termsVersion ?? '—'}
                      </small>
                      <p role="status">
                        {quote.authorized
                          ? 'Autorização financeira registrada.'
                          : 'Aguardando autorização financeira independente.'}
                      </p>
                      {role === 'FINANCIAL_AUTHORIZER' && !quote.authorized && (
                        <button
                          className="btn-primary"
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
                      {(role === 'BENEFICIARY' || role === 'REPRESENTATIVE') && (
                        <button
                          className="btn-primary"
                          disabled={
                            disabled ||
                            !quote.authorized ||
                            Date.parse(quote.expiresAt) <= Date.parse(data.now)
                          }
                          onClick={() => execute(row.claimId, quote)}
                        >
                          Confirmar e executar simulação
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
    </section>
  );
}
