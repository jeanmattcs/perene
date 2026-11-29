import { useGuidance, GuideToggle } from '../guide/useGuidance';
import { ContextualGuide } from '../guide/ContextualGuide';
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
import { DossierPanel, ActList } from './DossierPanel';
import ProcessOverview, { sections, type Section } from './ProcessOverview';
export default function Succession() {
  const [guided, setGuided] = useGuidance();
  const requested = new URLSearchParams(location.search).get('section');
  const [section, setSection] = useState<Section>(
    sections.some((s) => s.id === requested) ? (requested as Section) : 'overview',
  );
  useEffect(() => {
    const sync = () => {
      const id = new URLSearchParams(location.search).get('section');
      setSection(sections.some((s) => s.id === id) ? (id as Section) : 'overview');
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const [switching, setSwitching] = useState(false);
  const [selectedActor, setSelectedActor] = useState('');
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
    if (!v.caseId) setSection((s) => (s === 'overview' || s === 'people' ? s : 'overview'));
  };
  useEffect(() => {
    void refresh()
      .catch((e) => {
        if (e?.status !== 401) setError(e.message);
      })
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
      if (path === '/demo/role') {
        setSection('overview');
        history.replaceState(null, '', '/?view=succession');
        setSwitching(false);
      }
      setNotice(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na operação.');
      if (path === '/demo/role') {
        try {
          await refresh();
        } catch {
          /* keep error */
        }
      }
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
  const open = (id: Section) => {
    if (id === section) return;
    setNotice('');
    setSection(id);
    history.pushState(null, '', '/?view=succession&section=' + id);
    requestAnimationFrame(() => document.getElementById('process-content')?.focus());
  };
  const closed = view?.state === 'SETTLED' || view?.state === 'REVOKED';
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
    <div className="process-app">
      <header className="process-header">
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <nav aria-label="Navegação principal">
          <a href="/?view=demo">Início e demonstrações</a>
          {ctx?.role === 'HOLDER' && <a href="/?view=registry">Registro patrimonial</a>}
        </nav>
        <GuideToggle enabled={guided} change={setGuided} />
      </header>
      <main className="process-main">
        {error && (
          <div role="alert" className="process-alert">
            <strong>Não foi possível concluir</strong>
            <p>{error}</p>
            <button
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError('');
                void refresh()
                  .catch((e) => setError(e.message))
                  .finally(() => setBusy(false));
              }}
            >
              Atualizar informações
            </button>
          </div>
        )}
        {!ctx ? (
          <section className="process-section">
            <h1>{busy ? 'Carregando seu processo' : 'Nenhum processo aberto'}</h1>
            <p>
              {busy
                ? 'Estamos consultando as informações disponíveis.'
                : 'Escolha uma família fictícia para iniciar a demonstração.'}
            </p>
            {!busy && (
              <a className="jury-cta" href="/">
                Abrir demonstração
              </a>
            )}
          </section>
        ) : (
          <>
            <div className="process-top">
              <div>
                <p className="process-kicker">
                  FAMÍLIA {ctx.scenario === 'A' ? 'ALMEIDA' : 'DUARTE'}
                </p>
                <h1>
                  {ctx.role === 'BENEFICIARY'
                    ? 'Meu recebimento'
                    : ctx.role === 'GUARDIAN'
                      ? 'Confirmação do falecimento'
                      : ctx.role === 'OPERATOR'
                        ? 'Atendimento da família'
                        : ctx.role === 'ADVISOR'
                          ? 'Acompanhamento da família'
                          : ctx.role === 'REPRESENTATIVE'
                            ? 'Recebimento protegido'
                            : ctx.role === 'FINANCIAL_AUTHORIZER'
                              ? 'Autorizações de recebimento'
                              : 'Acompanhar sucessão'}
                </h1>
              </div>
              <div className="process-profile">
                <span className="process-kicker">PERSONAGEM DA DEMONSTRAÇÃO</span>
                <strong>{name(ctx.actorId)}</strong>
                <small>{labels[ctx.role] ?? ctx.role}</small>
                <button
                  className="process-link"
                  aria-expanded={switching}
                  disabled={busy}
                  onClick={() => {
                    setSelectedActor(ctx.actorId);
                    setSwitching((v) => !v);
                  }}
                >
                  Trocar personagem
                </button>
              </div>
            </div>
            {switching && (
              <section className="process-role-switch">
                <h2>Experimente outro papel</h2>
                <p>
                  Somente para a demonstração: o sistema muda as ações e os dados autorizados de
                  acordo com o personagem selecionado.
                </p>
                <label className="field">
                  Quem você representa?
                  <select
                    disabled={busy}
                    value={selectedActor}
                    onChange={(e) => setSelectedActor(e.target.value)}
                  >
                    {ctx.actors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} — {labels[a.role]}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  className="primary"
                  disabled={busy || !selectedActor || selectedActor === ctx.actorId}
                  onClick={() =>
                    void action('/demo/role', { actorId: selectedActor }, 'Perfil alterado.')
                  }
                >
                  Confirmar personagem
                </button>
                <button disabled={busy} onClick={() => setSwitching(false)}>
                  Fechar
                </button>
              </section>
            )}
            {notice && (
              <div
                className={
                  notice === 'Perfil alterado.' ? 'process-notice compact' : 'process-notice'
                }
                role="status"
              >
                <span aria-hidden="true">✓</span> {notice}
              </div>
            )}
            {!view ? (
              <section className="process-section" role="status">
                {error
                  ? 'Não foi possível carregar o processo. Use Atualizar informações para tentar novamente.'
                  : 'Atualizando informações do processo…'}
              </section>
            ) : (
              <div className="process-shell">
                <aside className="process-sidebar">
                  <nav aria-label="Seções do processo">
                    {sections
                      .filter((s) => view.caseId || s.id === 'overview' || s.id === 'people')
                      .map((s) => (
                        <button
                          key={s.id}
                          aria-current={section === s.id ? 'page' : undefined}
                          onClick={() => open(s.id)}
                        >
                          <span>{s.label}</span>
                          <small>{s.description}</small>
                        </button>
                      ))}
                  </nav>

                  <details className="process-reset">
                    <summary>Opções da demonstração</summary>
                    <p>Reiniciar encerra a sessão atual. Use apenas se quiser começar de novo.</p>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm('Reiniciar esta demonstração?')) {
                          void get('/demo/reset', {}, ctx.csrfToken)
                            .then(() => location.assign('/'))
                            .catch((e) => setError(e.message));
                        }
                      }}
                    >
                      Reiniciar demonstração
                    </button>
                  </details>
                </aside>
                <div
                  id="process-content"
                  className="process-content"
                  tabIndex={-1}
                  aria-busy={busy}
                >
                  {section === 'overview' && (
                    <ProcessOverview ctx={ctx} view={view} open={open} name={name} />
                  )}
                  {guided && (
                    <ContextualGuide
                      ctx={ctx}
                      view={view}
                      section={section}
                      open={open}
                      chooseRole={() => {
                        setSelectedActor(ctx.actorId);
                        setSwitching(true);
                        requestAnimationFrame(() =>
                          document
                            .querySelector<HTMLSelectElement>('.process-role-switch select')
                            ?.focus(),
                        );
                      }}
                    />
                  )}
                  {section === 'people' && (
                    <section className="process-section">
                      <div className="process-section-heading">
                        <h2>
                          {ctx.role === 'BENEFICIARY'
                            ? 'Minha solicitação'
                            : ctx.role === 'GUARDIAN'
                              ? 'Confirmar o falecimento'
                              : ctx.role === 'REPRESENTATIVE'
                                ? 'Comprovar representação'
                                : ctx.role === 'ADVISOR'
                                  ? 'Acompanhar a família'
                                  : 'Pessoas e comunicação'}
                        </h2>
                        <p>
                          {ctx.role === 'BENEFICIARY'
                            ? 'Confira seu convite e envie os comprovantes indicados.'
                            : ctx.role === 'GUARDIAN'
                              ? 'Confirme o evento somente se tiver conhecimento dele.'
                              : ctx.role === 'REPRESENTATIVE'
                                ? 'Apresente os comprovantes de vínculo e da conta do beneficiário.'
                                : 'Acompanhe convites, vínculos e confirmações da família.'}
                        </p>
                      </div>
                      {!view.caseId ? (
                        <>
                          <section className="panel">
                            <h2>Comunicação do evento</h2>
                            {staff ? (
                              <>
                                <p>
                                  Uma comunicação não comprova o evento e não autoriza a
                                  movimentação.
                                </p>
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

                          {ctx.role === 'HOLDER' && (
                            <a href="/?view=registry" className="jury-cta">
                              Abrir registro patrimonial
                            </a>
                          )}
                        </>
                      ) : closed ? (
                        <p>
                          O processo não recebe novos convites ou confirmações. Consulte a visão
                          geral e o histórico.
                        </p>
                      ) : (
                        <>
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
                                    {labels[c.state]} · {c.reservedUnits?.toLocaleString('pt-BR')}{' '}
                                    cotas reservadas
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
                                    disabled={busy || c.state !== 'INVITED'}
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
                              documents={view.evidence ?? []}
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
                                Revise a evidência compartilhada, sem acesso aos valores
                                patrimoniais.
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
                          {ctx.role === 'HOLDER' && (
                            <p>
                              O registro da vontade fica protegido durante o processo. As pessoas de
                              confiança e o cartório acompanham as etapas.
                            </p>
                          )}
                          {ctx.role === 'FINANCIAL_AUTHORIZER' && (
                            <p>
                              As confirmações e convites são responsabilidade dos demais
                              personagens.
                            </p>
                          )}
                        </>
                      )}
                    </section>
                  )}
                  {view.caseId && section === 'documents' && (
                    <div>
                      {ctx.role === 'ADVISOR' && !closed && (
                        <section className="process-section">
                          <h2>Enviar comprovante</h2>
                          <p>
                            Apresente a certidão fictícia para revisão do cartório. Os exemplos
                            inválidos servem para testar o bloqueio.
                          </p>
                          {ctx.role === 'ADVISOR' && (
                            <>
                              <button disabled={busy} onClick={() => evidence('DEATH', null)}>
                                Enviar comprovante fictício
                              </button>{' '}
                              <details>
                                <summary>Testar documentos inválidos</summary>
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
                              </details>
                            </>
                          )}
                        </section>
                      )}
                      {ctx.role === 'BENEFICIARY' && !closed && own && own.state !== 'INVITED' && (
                        <section className="process-section">
                          <h2>Seus documentos</h2>
                          <p>Envie os comprovantes na sua solicitação individual.</p>
                          <button className="primary" onClick={() => open('people')}>
                            Abrir minha solicitação
                          </button>
                        </section>
                      )}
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
                        <section className="process-section">
                          <h2>Termos e comprovantes emitidos</h2>
                          <p>
                            Documentos produzidos pelas decisões do processo. Confira a origem ou
                            salve uma cópia quando precisar.
                          </p>
                          <ActList
                            acts={view.dossier.acts}
                            claimName={(id) =>
                              name(view.claims?.find((c) => c.id === id)?.beneficiaryId ?? '')
                            }
                            instructionId={view.dossier.instructionId}
                          />
                        </section>
                      )}
                    </div>
                  )}
                  {view.caseId && section === 'review' && (
                    <section className="process-section">
                      <div className="process-section-heading">
                        <h2>Decisões sobre o caso</h2>
                        <p>
                          Entenda as condições, os impedimentos e por que o patrimônio pode ou não
                          ser recebido.
                        </p>
                      </div>
                      <h3 id="opinions">Análise das regras de sucessão</h3>
                      {operator && !closed && (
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
                            <p key={reason}>
                              {labels[reason] ??
                                'Condição específica da regra fictícia. Consulte os detalhes técnicos.'}
                            </p>
                          ))}
                          {o.decision.missingEvidence.length > 0 && (
                            <p>
                              Pendências:{' '}
                              {o.decision.missingEvidence
                                .map((e) => labels[e] ?? 'Documento complementar')
                                .join(', ')}
                              .
                            </p>
                          )}
                          <small>
                            Destino:{' '}
                            {labels[o.decision.requiredDestination] ??
                              o.decision.requiredDestination}
                          </small>
                          <details>
                            <summary>Regras fictícias aplicadas</summary>
                            <ul>
                              {o.decision.policyRefs.map((ref) => (
                                <li key={ref}>{ref}</li>
                              ))}
                            </ul>
                          </details>
                          {view.dossier?.acts
                            .filter((a) => a.kind === 'OPINION_ISSUED' && a.resourceId === o.id)
                            .map((a) => (
                              <p key={a.id}>
                                <a
                                  className="nav-link"
                                  href={'/?view=act&id=' + encodeURIComponent(a.id)}
                                >
                                  Consultar parecer e seus fundamentos
                                </a>
                              </p>
                            ))}
                        </div>
                      ))}
                      <p className="note">
                        O parecer usa regras fictícias, não autoriza movimentação e não substitui
                        revisão jurídica. As decisões e movimentações são inteiramente simuladas.
                      </p>

                      {!view.opinions?.length && (
                        <p>
                          Nenhuma decisão disponível para este perfil. A análise depende da revisão
                          dos documentos e das confirmações necessárias.
                        </p>
                      )}
                    </section>
                  )}
                  {view.caseId && section === 'receiving' && (
                    <section className="process-section">
                      <div className="process-section-heading">
                        <h2>Recebimento do patrimônio</h2>
                        <p>
                          Manter as cotas significa conservar o investimento. Resgatar significa
                          converter as cotas em dinheiro, com as condições aplicáveis.
                        </p>
                      </div>
                      {settlementPanel ?? <p>Nenhuma operação disponível para este perfil.</p>}
                    </section>
                  )}
                  {view.caseId && section === 'history' && (
                    <div>
                      <section className="process-section">
                        <h2>Histórico e comprovantes</h2>
                        <p>
                          Consulte os atos registrados para este personagem. Documentos assinados
                          podem ser abertos, verificados e salvos.
                        </p>
                        {ctx.role === 'HOLDER' && (
                          <a href="/?view=registry" className="nav-link">
                            Consultar registro e auditoria completa →
                          </a>
                        )}
                      </section>
                      {view.dossier && (
                        <DossierPanel
                          dossier={view.dossier}
                          view={view}
                          claimName={(id) =>
                            name(view.claims?.find((c) => c.id === id)?.beneficiaryId ?? '')
                          }
                        />
                      )}

                      {!view.dossier && (
                        <section className="process-section">
                          <p>Nenhum comprovante disponível para este perfil.</p>
                        </section>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
      <footer>Perene · Demonstração educacional. Nenhum dado ou patrimônio real.</footer>
    </div>
  );
}
