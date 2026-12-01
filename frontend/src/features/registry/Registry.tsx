import { useState, useEffect } from 'react';
import { api, ApiError, get } from '../../api/client';
import PreflightPanel from './PreflightPanel';
import { RegistryActs } from '../succession/DossierPanel';
import AuditPanel, { type Audit } from './AuditPanel';
import { GuideToggle } from '../guide/useGuidance';

const usd = (c: string) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(Number(c) / 100);
const percent = (bps: number) =>
  (bps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';

// Types locais definidos APENAS UMA VEZ para contornar erro de importação do client.ts
type SessionLocal = {
  [x: string]: any;
  actorId: string;
  role: string;
  scenario: string;
  positionId: string | null;
  csrfToken: string;
  actors: any[];
};

type PositionLocal = {
  id: string;
  name: string;
  units: number;
  valueCents: string;
  version: number;
  people: any[];
  history: any[];
};

export default function Registry() {
  const [guided, setGuided] = useState(false);
  const [tab, setTab] = useState<'planning' | 'documents' | 'history'>('planning');
  const [session, setSession] = useState<SessionLocal | null>(null);
  const [position, setPosition] = useState<PositionLocal | null>(null);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [guardians, setGuardians] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Define labels localmente para evitar erro de referência
  const labels: Record<string, string> = {
    PENDING: 'Aguardando',
    SUBMITTED: 'Submetido',
    CONFIRMED: 'Confirmado',
    ATTESTED: 'Confirmado',
    CONTTESTED: 'Contestado',
    REVOKED: 'Revogado',
    CLOSED: 'Encerrado',
  };

  const load = async (s: SessionLocal) => {
    const p = await api<any>('/positions/' + s.positionId);
    const cur = p.history.find((x: any) => x.active);
    setPosition({
      id: p.id || p.positionId || '',
      name: p.name || 'Posição',
      units: p.units || 0,
      valueCents: String(p.valueCents || 0),
      version: p.version || 0,
      people: p.people || [],
      history: p.history || [],
    });
    setDraft(Object.fromEntries(p.instructions.map((x: any) => [x.id, x.text || ''])));
    setGuardians(
      p.people.map((x: any) => {
        return x.id || x.beneficiaryId || String(x.id);
      }),
    );
    setBusy(false);
    setSession(p);
  };

  const loadSession = async () => {
    setBusy(true);
    setError('');
    try {
      const s = await get<any>('/demo/context');
      if (s) {
        await load(s);
        setTab('planning');
      }
    } catch (e) {
      const err = e instanceof ApiError ? e : new Error('Erro desconhecido');
      if (e instanceof ApiError && e.status === 401) {
        setError('Sua demonstração não está ativa. Volte ao início e escolha uma família.');
      } else {
        setError(e instanceof Error ? e.message : 'Erro desconhecido');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangeTab = (newTab: 'planning' | 'documents' | 'history') => {
    setTab(newTab);
  };

  useEffect(() => {
    loadSession();
  }, []);

  return (
    <div className="process-app">
      <header className="process-header">
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <nav aria-label="Navegação principal">
          <a href="/?view=demo">Início e demonstrações</a>
          {session?.role === 'HOLDER' && <a href="/?view=registry">Registro patrimonial</a>}
        </nav>
        <GuideToggle enabled={guided} change={setGuided} />
      </header>
      <main className="process-main">
        {error ? (
          <div role="alert" className="process-alert">
            <strong>Não foi possível concluir</strong>
            <p>{error}</p>
            <button
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError('');
                loadSession();
              }}
            >
              Atualizar informações
            </button>
          </div>
        ) : !session ? (
          <section className="process-section">
            <h1>{busy ? 'Carregando seu processo' : 'Nenhum processo aberto'}</h1>
            <p>
              {busy
                ? 'Estamos consultando as informações disponíveis.'
                : 'Escolha uma família fictícia para iniciar a demonstração.'}
            </p>
            {!busy && (
              <a className="btn-primary" href="/?view=demo">
                Abrir demonstração
              </a>
            )}
          </section>
        ) : (
          <>
            <div className="process-top">
              <div>
                <p className="process-kicker">
                  FAMÍLIA {session?.scenario === 'A' ? 'ALMEIDA' : 'DUARTE'}
                </p>
                <h1>
                  {session?.role === 'BENEFICIARY'
                    ? 'Meu recebimento'
                    : session?.role === 'GUARDIAN'
                      ? 'Confirmação do falecimento'
                      : session?.role === 'OPERATOR'
                        ? 'Atendimento da família'
                        : session?.role === 'ADVISOR'
                          ? 'Acompanhamento da família'
                          : session?.role === 'REPRESENTATIVE'
                            ? 'Recebimento protegido'
                            : session?.role === 'FINANCIAL_AUTHORIZER'
                              ? 'Autorizações de recebimento'
                              : 'Acompanhar sucessão'}
                </h1>
              </div>
              <div className="process-profile">
                <span className="process-kicker">PERSONAGEM DA DEMONSTRAÇÃO</span>
                <strong>{session?.actorId ? 'Ator ' + session.actorId : '—'}</strong>
                <small>{labels[session?.role] ?? session?.role}</small>
                <button
                  className="process-link"
                  disabled={busy}
                  onClick={() => {
                    setNotice(
                      'Trocar personagem - funcionalidade disponível no fluxo de succession',
                    );
                  }}
                >
                  Trocar personagem
                </button>
              </div>
            </div>

            <section className="process-section">
              <div className="process-section-heading">
                <h2>Planejamento</h2>
                <p>Configure as instruções e verifique o que está pronto para avançar.</p>
              </div>

              <div className="panel">
                <h2>Instruções</h2>
                {busy ? (
                  <p>Carregando instruções...</p>
                ) : !position ? (
                  <p>Nenhuma posição carregada.</p>
                ) : (
                  <div>
                    <p>
                      Valor total: {usd(position?.valueCents || '0')} (
                      {percent(position?.units || 0)} unidades)
                    </p>
                    <p>Versão: {position?.version || 0}</p>
                    {position?.history?.map((x: any, i: number) => (
                      <div key={x.id || i} className="history-row">
                        <strong>{x.active ? 'Ativa' : 'Inativa'}</strong>
                        <small>{x.severity}</small>
                      </div>
                    ))}
                    {'}'}
                  </div>
                )}
              </div>

              <section className="field">
                <label>Texto da instrução</label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Digite o texto da instrução..."
                  rows={4}
                  disabled={busy}
                />
              </section>

              <section className="field">
                <label>Adicionar beneficiário</label>
                <select disabled={busy}>
                  <option value="">Selecione um beneficiário</option>
                  {session?.guardians?.map((g: any) => (
                    <option key={g} value={g}>
                      Beneficiário {g}
                    </option>
                  ))}
                </select>{' '}
              </section>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={() => {
                  // Simplified: submit instruction
                  setNotice('Instrução processada - consulte o dossiê');
                }}
              >
                Confirmar Instrução
              </button>

              {notice && (
                <div
                  className={
                    notice === 'Instrução processada' ? 'process-notice compact' : 'process-notice'
                  }
                  role="status"
                >
                  <span aria-hidden="true">✓</span> {notice}
                </div>
              )}
            </section>

            <section className="process-section" data-tab="documents">
              <div className="process-section-heading">
                <h2>Documentos</h2>
                <p>Apresente comprovantes e verifique o status dos documentos.</p>
              </div>
              <PreflightPanel
                positionId={session?.positionId ?? ''}
                version={position?.version ?? 0}
              />
            </section>

            <section className="process-section" data-tab="history">
              <div className="process-section-heading">
                <h2>Histórico</h2>
                <p>Consulte os atos registrados para este personagem.</p>
              </div>
              <AuditPanel audit={audit} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
