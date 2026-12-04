import { useDemoContext } from '../guide/useDemoContext';
import { useGuidance, GuideToggle } from '../guide/useGuidance';
import React, { useEffect, useState } from 'react';

import { api, ApiError } from '../../api/client';
import PreflightPanel from './PreflightPanel';
import { guardianRelationship } from '../succession/guardianPresentation';
import { RegistryActs } from '../succession/DossierPanel';
import AuditPanel, { type Audit } from './AuditPanel';
import { AppShell } from '../../components/AppShell';
import { Icon } from '../../components/icons';
import { jurisdictionName } from '../guide/jurisdictions';

type Session = { scenario: 'A' | 'B'; positionId: string; csrfToken: string };
type Person = {
  id: string;
  name: string;
  role: 'BENEFICIARY' | 'GUARDIAN';
  jurisdiction?: string | null;
};
type Allocation = { beneficiaryId: string; basisPoints: number };
type Instruction = {
  id: string;
  version: number;
  active: boolean;
  text: string;
  createdAt: string;
  allocations: Allocation[];
  guardianIds: string[];
};
type Position = {
  id: string;
  name: string;
  units: number;
  valueCents: string;
  holderJurisdiction?: string | null;
  structureJurisdiction?: string;
  version: number;
  people: Person[];
  history: Instruction[];
};

const usd = (c: string) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(Number(c) / 100);
const percent = (bps: number) =>
  (bps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
export default function Registry() {
  const [guided, setGuided] = useGuidance();
  const entryContext = useDemoContext(!new URLSearchParams(location.search).has('fresh'));
  const restrictedEntry =
    entryContext.status === 'active' && entryContext.context?.role !== 'HOLDER';
  const [tab, setTab] = useState<'planning' | 'documents' | 'history'>('planning');
  const [editing, setEditing] = useState(false);
  const [locked, setLocked] = useState(false);
  const [session, setSession] = useState<Session | null>(null),
    [position, setPosition] = useState<Position | null>(null),
    [audit, setAudit] = useState<Audit | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({}),
    [guardians, setGuardians] = useState<string[]>([]),
    [text, setText] = useState('');
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const load = async (s: Session) => {
    const p = await api<Position>('/positions/' + s.positionId);
    const cur = p.history.find((x) => x.active);
    setPosition(p);
    setDraft(
      Object.fromEntries(
        p.people
          .filter((x) => x.role === 'BENEFICIARY')
          .map((b, i) => [
            b.id,
            String(
              (cur?.allocations.find((x) => x.beneficiaryId === b.id)?.basisPoints ??
                (s.scenario === 'A' ? (i === 0 ? 6000 : 4000) : 5000)) / 100,
            ),
          ]),
      ),
    );
    setGuardians(
      cur?.guardianIds ?? p.people.filter((x) => x.role === 'GUARDIAN').map((x) => x.id),
    );
    setText(cur?.text ?? '');
    const [trail, caseView] = await Promise.all([
      api<Audit>('/positions/' + s.positionId + '/audit'),
      api<{ caseId: string | null }>('/succession'),
    ]);
    setAudit(trail);
    setLocked(!!caseView.caseId);
  };
  useEffect(() => {
    if (new URLSearchParams(location.search).get('fresh') === '1') {
      setBusy(false);
      return;
    }
    void (async () => {
      try {
        const s = await api<Session>('/demo/session');
        setSession(s);
        await load(s);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 401))
          setError(e instanceof Error ? e.message : 'Falha ao carregar.');
      } finally {
        setBusy(false);
      }
    })();
  }, []);
  useEffect(() => {
    if (position && !busy && location.hash === '#preflight')
      requestAnimationFrame(() =>
        document.getElementById('preflight')?.scrollIntoView({ block: 'start' }),
      );
  }, [position, busy]);
  const start = async (scenario: 'A' | 'B') => {
    setBusy(true);
    setError('');
    setNotice('');
    setPosition(null);
    setLocked(false);
    setTab('planning');
    setAudit(null);
    try {
      const s = await api<Session>('/demo/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario }),
      });
      setSession(s);
      await load(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao iniciar.');
    } finally {
      setBusy(false);
    }
  };
  const total = Object.values(draft).reduce(
    (n, s) => n + Math.round(Number(s.replace(',', '.')) * 100),
    0,
  );
  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !position || locked) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ version: number }>('/positions/' + position.id + '/instructions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Perene-CSRF': session.csrfToken },
        body: JSON.stringify({
          expectedVersion: position.version,
          allocations: Object.entries(draft).map(([beneficiaryId, v]) => ({
            beneficiaryId,
            basisPoints: Math.round(Number(v.replace(',', '.')) * 100),
          })),
          guardianIds: guardians,
          text,
        }),
      });
      setNotice(
        position.version === 0
          ? 'Sua vontade foi registrada com sucesso.'
          : 'Sua vontade foi atualizada. As versões anteriores permanecem preservadas.',
      );
      await load(session);
      setEditing(false);
      requestAnimationFrame(() => document.getElementById('registry-result')?.focus());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao publicar.');
    } finally {
      setBusy(false);
    }
  };
  const reload = async () => {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      await load(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    } finally {
      setBusy(false);
    }
  };
  const tabs = [
    {
      id: 'planning',
      icon: 'pen',
      label: 'Minha vontade',
      hint: 'Beneficiários e pessoas de confiança',
    },
    { id: 'documents', icon: 'file', label: 'Documentos', hint: 'Termos e comprovantes' },
    { id: 'history', icon: 'history', label: 'Histórico', hint: 'Versões e auditoria' },
  ] as const;
  const sectionNode = position ? (
    <div className="section-nav">
      <p className="section-nav-title">Registro</p>
      <nav aria-label="Seções do registro">
        {tabs.map((t) => (
          <button
            key={t.id}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.icon} />
            <span className="sn-text">
              <span>{t.label}</span>
              <small>{t.hint}</small>
            </span>
          </button>
        ))}
      </nav>
    </div>
  ) : null;
  const asideNode = position ? (
    <div className="process-sidebar-help">
      <strong>Conheça a demonstração</strong>
      <p>Explore um caso completo com orientações passo a passo.</p>
      <a href="/?view=demo">Voltar ao guia →</a>
    </div>
  ) : null;
  return (
    <AppShell
      active="registry"
      crumb="Registro patrimonial"
      toolbar={
        <>
          <span className="env-badge">Demonstração</span>
          <GuideToggle enabled={guided} change={setGuided} />
        </>
      }
      section={sectionNode}
      aside={asideNode}
      footer="Perene · protótipo em desenvolvimento. Não substitui procedimento jurídico nem movimenta patrimônio real."
    >
      <main id="main-content" tabIndex={-1} className="process-main">
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {!position && busy ? (
          <section className="welcome" role="status">
            <h1>Carregando seu planejamento</h1>
            <p>Estamos consultando sua sessão.</p>
          </section>
        ) : !position ? (
          <section className="welcome">
            <p className="eyebrow">CONTINUIDADE PATRIMONIAL</p>
            <h1>Registrar uma vontade</h1>
            <p>
              Escolha uma família fictícia para indicar quem deverá receber o patrimônio e quem
              poderá confirmar o evento. Você poderá revisar as instruções antes de publicar.
            </p>
            <a className="guide-link" href="/?view=demo">
              Experimentar jornada guiada
            </a>
            {restrictedEntry ? (
              <section className="journey-session">
                <strong>O registro pertence ao titular.</strong>
                <p>
                  Você está utilizando outro personagem. Volte ao processo e selecione o titular
                  para consultar o planejamento, sem perder sua sessão.
                </p>
                <a className="product-primary" href="/?view=succession">
                  Voltar ao processo
                </a>
              </section>
            ) : (
              <p className="note">Ou explore uma família desde o início.</p>
            )}
            <div className="scenarios" hidden={restrictedEntry}>
              <button
                disabled={
                  busy ||
                  (entryContext.status === 'loading' && !location.search.includes('fresh=1'))
                }
                onClick={() => {
                  if (entryContext.status === 'active' || location.search.includes('fresh=1')) {
                    location.assign('/?view=demo&mode=free');
                    return;
                  }
                  void start('A');
                }}
              >
                Família Almeida<span>US$ 240 mil · 2 beneficiários</span>
              </button>
              <button
                disabled={
                  busy ||
                  (entryContext.status === 'loading' && !location.search.includes('fresh=1'))
                }
                onClick={() => {
                  if (entryContext.status === 'active' || location.search.includes('fresh=1')) {
                    location.assign('/?view=demo&mode=free');
                    return;
                  }
                  void start('B');
                }}
              >
                Família Duarte<span>US$ 380 mil · 2 beneficiários</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="intro">
              <div>
                <p className="eyebrow">SEU PLANEJAMENTO</p>
                <h1>{position.name}</h1>
                <small>
                  Titular: {jurisdictionName(position.holderJurisdiction)} · Estrutura patrimonial:{' '}
                  {jurisdictionName(position.structureJurisdiction)} (jurisdições fictícias)
                </small>
                <p>Escolha os beneficiários e as pessoas de confiança.</p>
              </div>
              <a className="nav-link" href="/?view=demo">
                Escolher outra família
              </a>
            </section>
            <div className="registry-summary">
              <span>Patrimônio fictício</span>
              <strong>{usd(position.valueCents)}</strong>
              <small>
                {position.version
                  ? 'Instrução vigente · versão ' + position.version
                  : 'Etapa 1 · registre a vontade'}
              </small>
            </div>
            <div className="process-content" aria-busy={busy}>
              {tab === 'planning' && position.version > 0 && (!editing || locked) && (
                <section id="registry-result" tabIndex={-1} className="panel registry-result">
                  <p className="eyebrow">VONTADE REGISTRADA</p>
                  <h2>{notice || 'A vontade está preservada.'}</h2>
                  <p>
                    A distribuição e as pessoas de confiança estão registradas. O termo pode ser
                    consultado a qualquer momento.
                  </p>
                  <div className="registry-result-columns">
                    <div className="registry-preserved">
                      {' '}
                      <h3>O que ficou preservado</h3>
                      <div className="value-allocations">
                        {position.history
                          .find((x) => x.active)
                          ?.allocations.map((a) => (
                            <div key={a.beneficiaryId}>
                              <strong>
                                {position.people.find((p) => p.id === a.beneficiaryId)?.name ??
                                  'Beneficiário'}
                                : {percent(a.basisPoints)}
                              </strong>
                              <span>
                                {usd(
                                  String(
                                    Math.round(
                                      (Number(position.valueCents) * a.basisPoints) / 10000,
                                    ),
                                  ),
                                )}
                              </span>
                            </div>
                          ))}
                      </div>
                      <small>
                        Valores estimados sobre o patrimônio exibido, não promessa de recebimento.
                        Instrução vigente: versão {position.version}.
                      </small>
                      <p className="value-trust">
                        Rede de confiança:{' '}
                        {position.history
                          .find((x) => x.active)
                          ?.guardianIds.map((id) => position.people.find((p) => p.id === id)?.name)
                          .filter(Boolean)
                          .join(', ')}
                        . Duas confirmações independentes são necessárias.
                      </p>
                      {position.history.length > 1 && (
                        <p>
                          {position.history.length - 1} versão(ões) anterior(es) preservada(s) no
                          histórico.
                        </p>
                      )}
                    </div>
                    <div className="registry-next">
                      {' '}
                      <PreflightPanel positionId={position.id} version={position.version} />
                      {guided && !locked && (
                        <p className="journey-transition">
                          <strong>Na próxima parte da história, o tempo avança.</strong> A família
                          precisará usar a vontade que você registrou. A comunicação fictícia do
                          falecimento inicia a análise, mas não libera patrimônio.
                        </p>
                      )}
                      <a className="product-primary" href="/?view=succession">
                        Continuar para o processo sucessório
                      </a>
                      <div className="product-actions">
                        <button type="button" onClick={() => setTab('documents')}>
                          Consultar termo registrado →
                        </button>
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(true);
                              setNotice('');
                            }}
                          >
                            Revisar planejamento
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              )}
              {tab === 'planning' && (!position.version || (editing && !locked)) && (
                <div className="registry-split registry-task">
                  <form onSubmit={publish} className="panel">
                    {locked && (
                      <div className="process-focus warning">
                        <div className="process-focus-icon">
                          <Icon name="alert" size={22} />
                        </div>
                        <div>
                          <h2>Registro preservado</h2>
                          <p>
                            A instrução usada na sucessão fica protegida contra alterações durante o
                            processo.
                          </p>
                          <a href="/?view=succession" className="jury-cta">
                            Acompanhar processo
                          </a>
                        </div>
                      </div>
                    )}
                    <div className="registry-allocation">
                      <h2>Distribuição do patrimônio</h2>
                      <p>
                        Defina a parte de cada pessoa para que todo o patrimônio tenha uma
                        destinação.
                      </p>
                      {position.people
                        .filter((p) => p.role === 'BENEFICIARY')
                        .map((p) => (
                          <label className="allocation" key={p.id}>
                            <span>
                              {p.name}
                              {p.jurisdiction && (
                                <small> · {jurisdictionName(p.jurisdiction)}</small>
                              )}
                            </span>
                            <span className="inputwrap">
                              <input
                                aria-label={'Percentual de ' + p.name}
                                inputMode="decimal"
                                type="number"
                                min="0.01"
                                max="100"
                                step="0.01"
                                required
                                disabled={locked || busy}
                                value={draft[p.id] ?? ''}
                                onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })}
                              />
                              %
                            </span>
                          </label>
                        ))}
                      <div className="total">
                        <span>Distribuição total</span>
                        <b>{Number.isFinite(total) ? percent(total) : '—'}</b>
                      </div>
                      <div
                        className={
                          'bar' + (total > 10000 ? ' over' : total < 10000 ? ' under' : '')
                        }
                      >
                        <div
                          style={{ width: Math.max(0, Math.min(100, total / 100 || 0)) + '%' }}
                        />
                      </div>
                    </div>
                    <div className="registry-guardians">
                      <h3>Quem pode ajudar a proteger sua vontade?</h3>
                      <p>Indique três pessoas para confirmar ou contestar o falecimento.</p>
                      <p className="guardian-explanation">
                        <strong>Duas de três confirmações são necessárias.</strong> Elas não podem
                        consultar valores nem movimentar o patrimônio. Uma contestação impede o
                        avanço.
                      </p>
                      {position.people
                        .filter((p) => p.role === 'GUARDIAN')
                        .map((p) => (
                          <label className="check guardian-person" key={p.id}>
                            <input
                              type="checkbox"
                              disabled={locked || busy}
                              checked={guardians.includes(p.id)}
                              onChange={(e) =>
                                setGuardians(
                                  e.target.checked
                                    ? [...guardians, p.id]
                                    : guardians.filter((x) => x !== p.id),
                                )
                              }
                            />
                            <span className="guardian-identity">
                              <strong>{p.name}</strong>
                              <small>{guardianRelationship(p.name)}</small>
                            </span>
                          </label>
                        ))}
                      <p className="guardian-count" role="status">
                        {guardians.length} de 3 pessoas selecionadas
                      </p>
                    </div>
                    <details>
                      <summary>Instruções adicionais (opcional)</summary>
                      <label className="field">
                        Instruções adicionais
                        <textarea
                          disabled={locked || busy}
                          maxLength={500}
                          rows={3}
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder="Use apenas informações fictícias."
                        />
                      </label>
                    </details>
                    {total !== 10000 && (
                      <p className="note">
                        A distribuição deve somar exatamente 100%. Ajuste os percentuais para
                        publicar.
                      </p>
                    )}
                    {guardians.length !== 3 && (
                      <p className="note">Selecione três pessoas de confiança para continuar.</p>
                    )}
                    <button
                      className="primary"
                      disabled={busy || locked || total !== 10000 || guardians.length !== 3}
                    >
                      {position.version ? 'Atualizar minha vontade' : 'Registrar minha vontade'}
                    </button>
                    <p className="note">
                      O registro preserva sua decisão para consulta futura. Não autoriza
                      transferência nem possui validade jurídica.
                    </p>
                    <button type="button" disabled={busy} onClick={() => void reload()}>
                      Recarregar
                    </button>
                    {position.version > 0 && (
                      <p>
                        <button
                          type="button"
                          className="process-link"
                          onClick={() => setTab('documents')}
                        >
                          Consultar termo registrado →
                        </button>
                      </p>
                    )}
                    {position.version > 0 && (
                      <p>
                        <a className="guide-link" href="/?view=succession">
                          Continuar para o processo sucessório
                        </a>
                      </p>
                    )}
                    {notice && (
                      <p role="status" className="success">
                        {notice}
                      </p>
                    )}
                  </form>
                </div>
              )}
              {tab === 'planning' && (!position.version || (editing && !locked)) && (
                <PreflightPanel positionId={position.id} version={position.version} />
              )}
              {tab === 'history' && (
                <>
                  <section className="panel">
                    <h2>Histórico</h2>
                    {position.history.length === 0 ? (
                      <p>Nenhuma instrução publicada ainda.</p>
                    ) : (
                      position.history.map((x) => (
                        <div className="history" key={x.id}>
                          <strong>Versão {x.version}</strong>
                          <small>
                            {x.active ? 'Vigente' : 'Substituída'} ·{' '}
                            {new Date(x.createdAt).toLocaleString('pt-BR')}
                          </small>
                          {x.allocations.map((a) => (
                            <div className="history-row" key={a.beneficiaryId}>
                              <span>
                                {position.people.find((p) => p.id === a.beneficiaryId)?.name ??
                                  'Beneficiário'}
                              </span>
                              <b>{percent(a.basisPoints)}</b>
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </section>
                  <AuditPanel audit={audit} />
                </>
              )}
              {tab === 'documents' && <RegistryActs version={position.version} />}
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}
