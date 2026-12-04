import { jurisdictionName } from '../guide/jurisdictions';
import { useGuidance, GuideToggle } from '../guide/useGuidance';
import { AppShell } from '../../components/AppShell';
import { Icon, type IconName } from '../../components/icons';
import { DashboardSkeleton } from '../../components/Skeleton';
import { ContextualGuide } from '../guide/ContextualGuide';
import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import SettlementPanel, { type Settlement } from './SettlementPanel';
import { ApiError, get } from '../../api/client';
import GuardianComposition from './GuardianComposition';
import { guardianRelationship } from './guardianPresentation';
import RepresentationPanel from './RepresentationPanel';
import type { Context, View, Opinion } from './types';
import { labels } from './labels';
import BeneficiaryInbox from './BeneficiaryInbox';
import EvidencePanel from './EvidencePanel';
import { DossierPanel, ActList } from './DossierPanel';
import ProcessOverview, { sections, type Section } from './ProcessOverview';
const sectionIcons: Record<Section, IconName> = {
  overview: 'overview',
  people: 'users',
  documents: 'file',
  review: 'scale',
  receiving: 'wallet',
  history: 'history',
};
const initials = (full: string) =>
  full
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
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
  const [financialHandoff, setFinancialHandoff] = useState(false);
  const [guidedRole, setGuidedRole] = useState<string | null>(null);
  const [guidedDestination, setGuidedDestination] = useState<Section | null>(null);
  const [ctx, setCtx] = useState<Context | null>(null),
    [view, setView] = useState<View | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  useEffect(() => {
    if (!retryAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const reportError = (e: unknown) => {
    if (e instanceof ApiError && e.status === 429) {
      const seconds = Math.max(1, e.retryAfterSeconds ?? 60);
      setRetryAt(Date.now() + seconds * 1000);
      setRemaining(seconds);
      setNeedsRefresh(true);
      setView(null);
      setError(
        'O limite de solicitações desta sessão foi atingido. Para evitar repetir uma operação sem confirmar seu resultado, atualize o processo quando o prazo terminar.',
      );
      return true;
    }
    setError(e instanceof Error ? e.message : 'Falha na operação.');
    return false;
  };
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
    setNeedsRefresh(false);
    setRetryAt(0);
    setRemaining(0);
    if (!v.caseId) setSection((s) => (s === 'overview' || s === 'people' ? s : 'overview'));
  };
  useEffect(() => {
    void refresh()
      .catch((e) => {
        if (e?.status !== 401) reportError(e);
      })
      .finally(() => setBusy(false));
  }, []);
  const action = async (path: string, body: unknown, success: string) => {
    if (!ctx || needsRefresh || Date.now() < retryAt) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (path === '/demo/role') flushSync(() => setView(null));
      await get(path, body, ctx.csrfToken);
      await refresh();
      if (path === '/demo/role') {
        const destination =
          guidedDestination &&
          guidedRole &&
          ctx.actors.some((a) => a.id === selectedActor && a.role === guidedRole)
            ? guidedDestination
            : financialHandoff &&
                ctx.actors.some((a) => a.id === selectedActor && a.role === 'FINANCIAL_AUTHORIZER')
              ? 'receiving'
              : ctx.actors.some((a) => a.id === selectedActor && a.role === 'GUARDIAN')
                ? 'people'
                : 'overview';
        setSection(destination);
        history.replaceState(
          null,
          '',
          '/?view=succession' + (destination === 'overview' ? '' : '&section=' + destination),
        );
        setFinancialHandoff(false);
        setGuidedRole(null);
        setGuidedDestination(null);
        setSwitching(false);
      }
      setNotice(success);
    } catch (e) {
      const rateLimited = reportError(e);
      if (path === '/demo/role' && !rateLimited) {
        try {
          await refresh();
        } catch (refreshError) {
          if (refreshError instanceof ApiError && refreshError.status === 429)
            reportError(refreshError);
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
          get<T>(path, body, ctx.csrfToken, signal).catch((e) => {
            if (e instanceof ApiError && e.status === 429) reportError(e);
            throw e;
          })
        }
        refresh={refresh}
        chooseAuthorizer={
          ctx.actors.some((a) => a.role === 'FINANCIAL_AUTHORIZER')
            ? () => {
                setGuidedRole(null);
                setGuidedDestination(null);
                setSelectedActor(ctx.actors.find((a) => a.role === 'FINANCIAL_AUTHORIZER')!.id);
                setFinancialHandoff(true);
                setSwitching(true);
                requestAnimationFrame(() =>
                  document.querySelector<HTMLSelectElement>('.process-role-switch select')?.focus(),
                );
              }
            : undefined
        }
      />
    ) : null;
  const sectionNode =
    ctx && view ? (
      <div className="section-nav">
        <p className="section-nav-title">Etapas do processo</p>
        <nav aria-label="Seções do processo">
          {sections
            .filter((s) => view.caseId || s.id === 'overview' || s.id === 'people')
            .map((s) => (
              <button
                key={s.id}
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => open(s.id)}
              >
                <Icon name={sectionIcons[s.id]} />
                <span className="sn-text">
                  <span>{s.label}</span>
                  <small>{s.description}</small>
                </span>
              </button>
            ))}
        </nav>
      </div>
    ) : null;
  const asideNode =
    ctx && view ? (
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
    ) : null;
  return (
    <AppShell
      active="succession"
      showRegistry={ctx?.role === 'HOLDER'}
      crumb="Acompanhar sucessão"
      toolbar={
        <>
          <span className="env-badge">Demonstração</span>
          <GuideToggle enabled={guided} change={setGuided} />
        </>
      }
      section={sectionNode}
      aside={asideNode}
      footer="Perene · Demonstração educacional. Nenhum dado ou patrimônio real."
    >
      <main id="main-content" tabIndex={-1} className="process-main">
        {error && (
          <div role="alert" className="process-alert">
            <strong>Não foi possível concluir</strong>
            <p>{error}</p>
            {remaining > 0 && <p role="status">Atualização disponível em {remaining} s.</p>}
            <button
              disabled={busy || remaining > 0}
              onClick={() => {
                setBusy(true);
                setError('');
                void refresh()
                  .catch(reportError)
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
            {busy && <DashboardSkeleton />}
            {!busy && (
              <div className="product-actions">
                <a className="jury-cta" href="/?view=demo&mode=free">
                  Escolher uma família fictícia
                </a>
                <a
                  className="product-secondary"
                  href={
                    requested === 'receiving'
                      ? '/?view=experiences#quote'
                      : requested === 'documents'
                        ? '/?view=experiences#document'
                        : '/?view=experiences'
                  }
                >
                  Experimentar cenário preparado
                </a>
              </div>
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
                <span className="avatar" aria-hidden="true">
                  {initials(name(ctx.actorId))}
                </span>
                <span className="process-kicker">PERSONAGEM DA DEMONSTRAÇÃO</span>
                <strong>{name(ctx.actorId)}</strong>
                <small>
                  {ctx.role === 'GUARDIAN'
                    ? guardianRelationship(name(ctx.actorId))
                    : (labels[ctx.role] ?? ctx.role)}
                </small>
                <button
                  className="process-link"
                  aria-expanded={switching}
                  disabled={busy}
                  onClick={() => {
                    setSelectedActor(ctx.actorId);
                    setGuidedRole(null);
                    setGuidedDestination(null);
                    setFinancialHandoff(false);
                    setSwitching((v) => !v);
                  }}
                >
                  Trocar personagem
                </button>
              </div>
            </div>
            {view &&
              !view.caseId &&
              ['documents', 'review', 'receiving', 'history'].includes(requested ?? '') && (
                <section className="journey-session">
                  <strong>Esta etapa precisa de uma sucessão aberta.</strong>
                  <p>
                    Continue a partir da vontade registrada ou experimente um cenário preparado sem
                    percorrer todas as etapas.
                  </p>
                  <a
                    className="product-secondary"
                    href={
                      requested === 'receiving' ? '/?view=experiences#quote' : '/?view=experiences'
                    }
                  >
                    Consultar experiências
                  </a>
                </section>
              )}
            {switching && (
              <section className="process-role-switch">
                <h2>Experimente outro papel</h2>
                <p>
                  Somente para a demonstração: cada papel tem uma responsabilidade própria. O
                  sistema muda as ações e os dados autorizados de acordo com o personagem
                  selecionado.
                </p>
                <label className="field">
                  Quem você representa?
                  <select
                    disabled={busy}
                    value={selectedActor}
                    onChange={(e) => setSelectedActor(e.target.value)}
                  >
                    {guidedRole && !selectedActor && <option value="">Escolha a pessoa</option>}
                    {ctx.actors
                      .filter((a) => !guidedRole || a.role === guidedRole)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} — {labels[a.role]}
                        </option>
                      ))}
                  </select>
                </label>

                <button
                  className="primary"
                  disabled={busy || needsRefresh || !selectedActor || selectedActor === ctx.actorId}
                  onClick={() =>
                    void action('/demo/role', { actorId: selectedActor }, 'Perfil alterado.')
                  }
                >
                  Confirmar personagem
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    setSwitching(false);
                    setGuidedRole(null);
                    setGuidedDestination(null);
                    setFinancialHandoff(false);
                  }}
                >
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
                {!error && <DashboardSkeleton />}
              </section>
            ) : (
              <div id="process-content" className="process-content" tabIndex={-1} aria-busy={busy}>
                {guided && (
                  <ContextualGuide
                    ctx={ctx}
                    view={view}
                    section={section}
                    open={open}
                    chooseRole={(role, destination, actorId) => {
                      const choices = ctx.actors.filter((a) => a.role === role);
                      setGuidedRole(role);
                      setGuidedDestination(destination ?? 'overview');
                      setSelectedActor(
                        actorId && choices.some((a) => a.id === actorId)
                          ? actorId
                          : choices.length === 1
                            ? choices[0].id
                            : '',
                      );
                      setFinancialHandoff(false);
                      setSwitching(true);
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLSelectElement>('.process-role-switch select')
                          ?.focus(),
                      );
                    }}
                  />
                )}
                {section === 'overview' && (
                  <ProcessOverview
                    ctx={ctx}
                    view={view}
                    open={open}
                    name={name}
                    hideNext={guided}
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
                              : 'Identifique os beneficiários e reúna confirmações sem expor informações a pessoas não autorizadas.'}
                      </p>
                    </div>
                    {!view.caseId ? (
                      <>
                        <section className="panel">
                          <h2>Comunicação do evento</h2>
                          {staff ? (
                            <>
                              <p>
                                A comunicação inicia a análise. O falecimento precisa ser comprovado
                                e confirmado antes que o recebimento possa avançar.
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
                        O processo não recebe novos convites ou confirmações. Consulte a visão geral
                        e o histórico.
                      </p>
                    ) : (
                      <>
                        {operator && (
                          <>
                            <h3>Beneficiários</h3>
                            <p>
                              O beneficiário pode nem saber que o patrimônio existe. Tente o contato
                              principal; se estiver desatualizado, use a caixa fictícia. O convite
                              não revela o patrimônio antes da verificação da identidade.
                            </p>
                            {view.claims?.map((c) => (
                              <div className="history" key={c.id}>
                                <strong>{name(c.beneficiaryId)}</strong>
                                {view.dossier?.contacts
                                  .filter((t) => t.claimId === c.id)
                                  .slice(0, 3)
                                  .reverse()
                                  .map((t, i) => (
                                    <p key={t.at + i} className="service-caption">
                                      {t.channel === 'PRIMARY'
                                        ? 'Contato principal'
                                        : 'Caixa fictícia'}
                                      :{' '}
                                      {t.outcome === 'STALE_CONTACT'
                                        ? 'desatualizado — use o canal alternativo'
                                        : t.outcome === 'DELIVERED'
                                          ? 'convite entregue'
                                          : t.outcome}
                                    </p>
                                  ))}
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
                                {c.state === 'INVITED' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setGuidedRole('BENEFICIARY');
                                      setGuidedDestination('people');
                                      setSelectedActor(c.beneficiaryId);
                                      setFinancialHandoff(false);
                                      setSwitching(true);
                                      requestAnimationFrame(() =>
                                        document
                                          .querySelector<HTMLSelectElement>(
                                            '.process-role-switch select',
                                          )
                                          ?.focus(),
                                      );
                                    }}
                                  >
                                    Continuar como {name(c.beneficiaryId)}
                                  </button>
                                )}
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
                            <div className="panel guardian-task">
                              <h3>Sua manifestação sobre o falecimento</h3>
                              <p>
                                Você foi indicado pelo titular para confirmar o evento, não para
                                aprovar uma transferência.
                              </p>
                              <p>
                                <strong>
                                  {view.deathApproved
                                    ? 'Comprovante revisado pelo operador'
                                    : 'Aguardando revisão do comprovante'}
                                </strong>
                              </p>
                              <p>
                                {view.deathApproved
                                  ? 'Confirme somente se tiver conhecimento do falecimento. Se identificar uma divergência, conteste.'
                                  : 'A instituição precisa aprovar a prova do falecimento antes que você possa responder.'}
                              </p>
                              <p className="guardian-explanation">
                                Sua decisão não libera patrimônio. Duas confirmações distintas e
                                nenhuma contestação pendente são necessárias para atender este
                                requisito.
                              </p>
                              <p role="status">
                                {view.ownAttestation === 'CONFIRM'
                                  ? 'Sua confirmação foi registrada nesta revisão.'
                                  : view.ownAttestation === 'CONTEST'
                                    ? 'Sua contestação foi registrada nesta revisão.'
                                    : closed
                                      ? 'O processo está encerrado.'
                                      : 'Você ainda não respondeu nesta revisão.'}
                              </p>
                              <p>
                                {view.confirmations ?? 0} confirmações · mínimo 2
                                {view.contests ? ' · Há contestação pendente.' : ''}
                              </p>
                              <button
                                disabled={
                                  busy || closed || !view.deathApproved || !!view.ownAttestation
                                }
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
                                disabled={
                                  busy || closed || !view.deathApproved || !!view.ownAttestation
                                }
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
                            </div>
                          </>
                        )}
                        <>
                          {operator && view.caseId && (
                            <GuardianComposition
                              casePath={casePath}
                              revision={view.sharedRevision ?? 0}
                              caseVersion={view.version}
                              chooseGuardian={
                                view.deathApproved
                                  ? (id) => {
                                      setSelectedActor(id);
                                      setFinancialHandoff(false);
                                      setSwitching(true);
                                      requestAnimationFrame(() =>
                                        document
                                          .querySelector<HTMLSelectElement>(
                                            '.process-role-switch select',
                                          )
                                          ?.focus(),
                                      );
                                    }
                                  : undefined
                              }
                              confirmations={view.confirmations ?? 0}
                              contests={view.contests ?? 0}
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
                            As confirmações e convites são responsabilidade dos demais personagens.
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
                        Entenda as condições, os impedimentos e por que o patrimônio pode ou não ser
                        recebido.
                      </p>
                    </div>
                    <h3 id="opinions">Condições de recebimento</h3>
                    {operator &&
                      !closed &&
                      (!view.deathApproved ||
                        (view.confirmations ?? 0) < 2 ||
                        (view.contests ?? 0) > 0) && (
                        <p role="status">
                          {(view.contests ?? 0) > 0
                            ? 'Resolva a contestação antes de emitir novas decisões.'
                            : !view.deathApproved
                              ? 'A instituição precisa revisar o comprovante do falecimento.'
                              : 'Ainda faltam confirmações independentes (mínimo de duas).'}
                        </p>
                      )}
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
                          {o.structure && o.jurisdiction && (
                            <>
                              Estrutura: {jurisdictionName(o.structure)} · Beneficiário:{' '}
                              {jurisdictionName(o.jurisdiction)} ·{' '}
                            </>
                          )}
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
                          {labels[o.decision.requiredDestination] ?? o.decision.requiredDestination}
                        </small>
                        <details>
                          <summary>Regras fictícias aplicadas</summary>
                          <p>
                            O motor reúne os documentos exigidos, mantém apenas as modalidades
                            permitidas por ambas as jurisdições e aplica o maior prazo.{' '}
                            {o.policyAsOf && (
                              <>Avaliação em {o.policyAsOf.split('-').reverse().join('/')}.</>
                            )}
                          </p>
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
                        Escolha entre manter o investimento ou resgatar em dinheiro, conforme as
                        condições do parecer. A operação depende das revisões e autorizações
                        exigidas.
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
                        Entenda como cada decisão foi tomada: consulte as instruções, os fundamentos
                        e os comprovantes disponíveis para seu perfil.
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
            )}
          </>
        )}
      </main>
    </AppShell>
  );
}
