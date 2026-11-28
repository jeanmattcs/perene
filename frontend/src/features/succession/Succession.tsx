import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import SettlementPanel, { type Settlement } from './SettlementPanel';
import { get } from '../../api/client';
import GuardianComposition from './GuardianComposition';
import RepresentationPanel from './RepresentationPanel';
import type { Context, View, Opinion } from './types';
import { labels } from './labels';
import BeneficiaryInbox from './BeneficiaryInbox';
import EvidencePanel from './EvidencePanel';
import { DossierPanel } from './DossierPanel';
export default function Succession() {
  const [ctx, setCtx] = useState<Context | null>(null),
    [view, setView] = useState<View | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const refresh = async () => {
    const c = await get<Context>('/demo/context');
    setCtx(c);
    const v = await get<View>('/succession');
    if (v.caseId && c.role !== 'GUARDIAN') {
      const o = await get<{ opinions: Opinion[] }>('/cases/' + v.caseId + '/opinions');
      v.opinions = o.opinions;
    }
    if (v.caseId) {
      v.settlement = await get<Settlement>('/cases/' + v.caseId + '/settlement');
    }
    setView(v);
  };
  useEffect(() => {
    void refresh()
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, []);
  const action = async (path: string, body: unknown, success: string) => {
    if (!ctx) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (path === '/demo/role') flushSync(() => setView(null));
      await get(path, body, ctx.csrfToken);
      await refresh();
      setNotice(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na operação.');
    } finally {
      setBusy(false);
    }
  };
  const name = (id: string) => ctx?.actors.find((a) => a.id === id)?.name ?? 'Beneficiário';
  const casePath = '/cases/' + view?.caseId;
  const staff = ctx?.role === 'OPERATOR' || ctx?.role === 'ADVISOR';
  const operator = ctx?.role === 'OPERATOR';
  const own = view?.claims?.[0];
  const evidence = (kind: string, claimId: string | null, fixtureId = 'VALID_FIXTURE') =>
    void action(
      casePath + '/evidence',
      { kind, claimId, fixtureId },
      'Evidência enviada para revisão.',
    );
  const settlementPanel =
    ctx && view?.settlement ? (
      <SettlementPanel
        key={ctx.actorId}
        data={view.settlement}
        casePath={casePath}
        role={ctx.role}
        actorId={ctx.actorId}
        opinions={view.opinions ?? []}
        busy={busy}
        name={name}
        action={action}
        request={<T,>(path: string, body?: unknown, signal?: AbortSignal) =>
          get<T>(path, body, ctx.csrfToken, signal)
        }
        refresh={refresh}
      />
    ) : null;
  return (
    <>
      <header>
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <a className="nav-link" href="/?view=demo">
          Jornadas guiadas
        </a>
        <span className="demo">Demonstração · papéis e dados fictícios</span>
      </header>
      <main>
        <section className="intro">
          <div>
            <p className="eyebrow">CONTINUIDADE PATRIMONIAL</p>
            <h1>Acompanhar sucessão</h1>
            <p>
              Modo livre: consulte o processo e experimente as ações de cada pessoa. Para seguir um
              roteiro explicado, volte às jornadas guiadas.
            </p>
          </div>
          {ctx?.role === 'HOLDER' && (
            <a className="nav-link" href="/?view=registry">
              Registro patrimonial
            </a>
          )}
        </section>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="success">
            {notice}
          </div>
        )}
        {!ctx ? (
          <section className="panel">
            <p>
              Você ainda não tem um processo aberto. Escolha uma das histórias na demonstração para
              começar.
            </p>
            <a href="/">Abrir demonstração</a>
          </section>
        ) : (
          <>
            <section className="panel">
              <label className="field">
                Quem você representa?
                <select
                  disabled={busy}
                  value={ctx.actorId}
                  onChange={(e) =>
                    void action('/demo/role', { actorId: e.target.value }, 'Perfil alterado.')
                  }
                >
                  {ctx.actors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {labels[a.role]}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                Escolha qual personagem você representa. As ações e informações disponíveis mudam
                conforme a responsabilidade dessa pessoa.
              </small>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm('Reiniciar esta demonstração?')) {
                    void get('/demo/reset', {}, ctx.csrfToken)
                      .then(() => window.location.assign('/'))
                      .catch((e) => setError(e.message));
                  }
                }}
              >
                Reiniciar demonstração
              </button>
            </section>
            {view && (
              <>
                <section className="summary">
                  <div>
                    <small>Etapa atual</small>
                    <strong className="version">{labels[view.state] ?? view.state}</strong>
                    <span>Família {ctx.scenario === 'A' ? 'Almeida' : 'Duarte'}</span>
                  </div>
                  <div>
                    <small>Confirmações da revisão atual</small>
                    <strong>{view.confirmations ?? 0}/3</strong>
                    <span>{view.contests ?? 0} contestações registradas</span>
                  </div>
                </section>
                {view.caseId && (
                  <section className="panel">
                    <h2>O que fazer agora</h2>
                    {view.contests ? (
                      <p>Há uma contestação em aberto. As saídas pendentes estão bloqueadas.</p>
                    ) : ctx.role === 'FINANCIAL_AUTHORIZER' ? (
                      <>
                        <p>
                          Confira a modalidade, os valores e o destino antes de autorizar a cotação.
                          Nenhuma transferência acontece ao autorizar.
                        </p>
                        <a className="nav-link" href="#financial">
                          Ir para cotações
                        </a>
                      </>
                    ) : operator ? (
                      <>
                        <p>
                          Revise comprovantes, pareceres e condições aplicáveis. Se o parecer
                          estiver vigente, confira os próximos passos.
                        </p>
                        <a className="nav-link" href="#opinions">
                          Ver pareceres jurisdicionais
                        </a>
                      </>
                    ) : (
                      <p>
                        Confira o estado da sua solicitação e as ações permitidas para seu perfil.
                      </p>
                    )}
                  </section>
                )}
                {!view.caseId ? (
                  <section className="panel">
                    <h2>Comunicação do evento</h2>
                    {staff ? (
                      <>
                        <p>Uma comunicação não comprova o evento e não autoriza a movimentação.</p>
                        <button
                          className="primary"
                          disabled={busy || view.positionVersion < 1}
                          onClick={() =>
                            void action(
                              '/cases',
                              {
                                positionId: ctx.positionId,
                                expectedVersion: view.positionVersion,
                                eventFixture: 'DEATH_REPORTED',
                              },
                              'Evento comunicado.',
                            )
                          }
                        >
                          Comunicar evento fictício
                        </button>
                        {view.positionVersion < 1 && (
                          <p>O titular precisa publicar uma instrução primeiro.</p>
                        )}
                      </>
                    ) : (
                      <p>Aguardando comunicação pelo assessor ou operador.</p>
                    )}
                  </section>
                ) : (
                  <div
                    className={
                      ctx.role === 'FINANCIAL_AUTHORIZER' ? 'layout financial-layout' : 'layout'
                    }
                  >
                    <section className="panel">
                      <h2>
                        {ctx.role === 'FINANCIAL_AUTHORIZER'
                          ? 'Revisão financeira'
                          : 'Ações disponíveis neste perfil'}
                      </h2>
                      {ctx.role === 'FINANCIAL_AUTHORIZER' && settlementPanel}
                      {ctx.role === 'ADVISOR' && (
                        <>
                          <h3>Comprovante do evento</h3>
                          <button disabled={busy} onClick={() => evidence('DEATH', null)}>
                            Enviar comprovante fictício
                          </button>{' '}
                          <button
                            disabled={busy}
                            onClick={() => evidence('DEATH', null, 'INCOMPLETE_FIXTURE')}
                          >
                            Enviar prova incompleta
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => evidence('DEATH', null, 'TAMPERED_FIXTURE')}
                          >
                            Enviar prova adulterada
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => evidence('DEATH', null, 'WRONG_SUBJECT_FIXTURE')}
                          >
                            Enviar prova de outra pessoa
                          </button>
                        </>
                      )}
                      {operator && (
                        <>
                          <h3>Beneficiários</h3>
                          <p>
                            Convide cada pessoa para que confirme sua identidade. Se o contato
                            principal falhar, use a caixa fictícia.
                          </p>
                          {view.claims?.map((c) => (
                            <div className="history" key={c.id}>
                              <strong>{name(c.beneficiaryId)}</strong>
                              <small>
                                {labels[c.state]} · {c.reservedUnits?.toLocaleString('pt-BR')} cotas
                                reservadas
                              </small>
                              <button
                                disabled={busy || c.state !== 'INVITED'}
                                onClick={() =>
                                  void action(
                                    casePath + '/invitations',
                                    { claimId: c.id },
                                    'Convite entregue à caixa fictícia do beneficiário.',
                                  )
                                }
                              >
                                Enviar convite
                              </button>
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void action(
                                    casePath + '/invitations',
                                    { claimId: c.id, channel: 'PRIMARY' },
                                    'Tentativa de contato registrada. Consulte o dossiê.',
                                  )
                                }
                              >
                                Tentar contato principal
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                      {ctx.role === 'BENEFICIARY' && (
                        <BeneficiaryInbox
                          invitations={view.invitations ?? []}
                          own={own}
                          busy={busy}
                          closed={view.state === 'SETTLED' || view.state === 'REVOKED'}
                          action={action}
                          evidence={evidence}
                        />
                      )}{' '}
                      {(staff || ctx.role === 'BENEFICIARY' || ctx.role === 'REPRESENTATIVE') &&
                        view.claims
                          ?.filter((c) => c.state !== 'INVITED' && c.state !== 'SETTLED')
                          .map((c) => (
                            <RepresentationPanel
                              key={c.id}
                              claimId={c.id}
                              data={c.representation}
                              role={ctx.role}
                              name={name}
                              busy={busy}
                              action={action}
                            />
                          ))}
                      {ctx.role === 'REPRESENTATIVE' && own && (
                        <>
                          <h3>Comprovantes do vínculo</h3>
                          <p>
                            Você representa somente este beneficiário. Nenhum valor poderá ser
                            creditado à sua conta pessoal.
                          </p>
                          <button
                            disabled={busy}
                            onClick={() => evidence('REPRESENTATION', own.id)}
                          >
                            Apresentar comprovante fictício de representação
                          </button>{' '}
                          <button
                            disabled={busy}
                            onClick={() => evidence('SUPERVISED_ACCOUNT', own.id)}
                          >
                            Apresentar comprovante fictício de conta supervisionada
                          </button>
                        </>
                      )}
                      {ctx.role === 'GUARDIAN' && (
                        <>
                          <p>
                            Revise a evidência compartilhada, sem acesso aos valores patrimoniais.
                          </p>
                          <button
                            disabled={busy || !view.deathApproved}
                            onClick={() =>
                              void action(
                                casePath + '/attestations',
                                {
                                  expectedSharedRevision: view.sharedRevision,
                                  decision: 'CONFIRM',
                                },
                                'Confirmação registrada.',
                              )
                            }
                          >
                            Confirmar evento
                          </button>{' '}
                          <button
                            disabled={busy || !view.deathApproved}
                            onClick={() =>
                              void action(
                                casePath + '/attestations',
                                {
                                  expectedSharedRevision: view.sharedRevision,
                                  decision: 'CONTEST',
                                },
                                'Contestação registrada.',
                              )
                            }
                          >
                            Contestar evento
                          </button>
                        </>
                      )}
                      {ctx.role === 'HOLDER' && (
                        <p>
                          O registro está congelado enquanto o caso sucessório estiver aberto. A
                          revogação congela saídas pendentes sem reverter operações concluídas.
                        </p>
                      )}
                      <>
                        {operator && view.caseId && (
                          <GuardianComposition
                            casePath={casePath}
                            revision={view.sharedRevision ?? 0}
                            busy={busy}
                            closed={view.state === 'SETTLED' || view.state === 'REVOKED'}
                            action={action}
                          />
                        )}
                      </>
                      <h3 id="opinions">Análise das regras de sucessão</h3>
                      {operator && (
                        <button
                          disabled={
                            busy ||
                            !view.deathApproved ||
                            (view.confirmations ?? 0) < 2 ||
                            (view.contests ?? 0) > 0
                          }
                          onClick={() =>
                            void action(
                              casePath + '/opinions',
                              { expectedVersion: view.version },
                              'Pareceres emitidos.',
                            )
                          }
                        >
                          Emitir pareceres
                        </button>
                      )}
                      {view.opinions?.map((o) => (
                        <div className="history" key={o.id}>
                          <strong>
                            {name(o.beneficiaryId)} ·{' '}
                            {labels[o.decision.outcome] ?? o.decision.outcome}
                          </strong>
                          <small>
                            {o.current ? 'Parecer vigente' : 'Parecer desatualizado'} · prazo{' '}
                            {o.decision.contestDays} dias
                          </small>
                          {o.decision.reasons.map((reason) => (
                            <p key={reason}>{labels[reason] ?? reason}</p>
                          ))}
                          {o.decision.missingEvidence.length > 0 && (
                            <p>
                              Pendências:{' '}
                              {o.decision.missingEvidence.map((e) => labels[e] ?? e).join(', ')}.
                            </p>
                          )}
                          <small>
                            Destino:{' '}
                            {labels[o.decision.requiredDestination] ??
                              o.decision.requiredDestination}
                            . Regras: {o.decision.policyRefs.join(', ') || 'Sem política aplicável'}
                            .
                          </small>
                        </div>
                      ))}
                      <p className="note">
                        O parecer usa regras fictícias, não autoriza movimentação e não substitui
                        revisão jurídica. As decisões e movimentações são inteiramente simuladas.
                      </p>
                      {ctx.role !== 'FINANCIAL_AUTHORIZER' && settlementPanel}
                    </section>
                    <div>
                      <EvidencePanel
                        evidence={view.evidence ?? []}
                        claims={view.claims ?? []}
                        operator={operator}
                        busy={busy}
                        closed={view.state === 'SETTLED' || view.state === 'REVOKED'}
                        name={name}
                        action={action}
                      />
                      {view.dossier && (
                        <DossierPanel
                          dossier={view.dossier}
                          claimName={(id) =>
                            name(view.claims?.find((c) => c.id === id)?.beneficiaryId ?? '')
                          }
                        />
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
      <footer>Perene · protótipo em desenvolvimento. Nenhum dado ou patrimônio real.</footer>
    </>
  );
}
