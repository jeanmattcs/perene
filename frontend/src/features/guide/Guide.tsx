import { useEffect, useRef, useState } from 'react';
import { prepareScenario, type Scenario, type Checkpoint } from './prepareScenario';
import { ApiError, get } from '../../api/client';
import DocumentPreview from '../succession/DocumentPreview';
import { ActList, type ActSummary } from '../succession/DossierPanel';

const steps = [
  'Registrar a vontade',
  'Verificar documentos',
  'Encontrar beneficiários',
  'Aplicar regras e confirmações',
  'Concluir com segurança',
];
const families = {
  A: {
    name: 'Família Almeida',
    initials: 'HA',
    title: 'Uma sucessão sem impedimentos',
    story:
      'Helena deixa dois beneficiários adultos. Clara prefere manter as cotas (partes do investimento); Miguel prefere receber em dinheiro.',
    detail:
      'Veja um documento adulterado, a recuperação do contato, a dupla aprovação e os comprovantes finais.',
    duration: 'Jornada recomendada',
  },
  B: {
    name: 'Família Duarte',
    initials: 'RD',
    title: 'Quando não se pode simplesmente pagar',
    story:
      'Rafael deixa Lia, menor de idade, e Theo, que enfrenta uma restrição na sua jurisdição.',
    detail: 'Veja uma conta supervisionada e como uma contestação impede a entrega indevida.',
    duration: 'Jornada de proteção',
  },
};

export default function Guide() {
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState<Awaited<ReturnType<typeof prepareScenario>> | null>(null);
  const [checkpoint, setCheckpoint] = useState<Checkpoint | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [docReady, setDocReady] = useState(false);
  const [scenario, setScenario] = useState<Scenario>('A');
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [acts, setActs] = useState<ActSummary[]>([]);
  const [audit, setAudit] = useState<boolean | null>(null);
  const [historyError, setHistoryError] = useState('');
  const next = useRef<(() => void) | null>(null);
  const active = useRef(false);
  const focus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!retryAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  useEffect(() => {
    if (checkpoint || ready || error) {
      focus.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      focus.current?.focus({ preventScroll: true });
    }
  }, [checkpoint, ready, error]);
  const pause = (cp: Checkpoint) =>
    new Promise<void>((resolve) => {
      next.current = resolve;
      setCurrentStep(cp.step);
      setDocReady(false);
      setCheckpoint(cp);
    });
  const advance = () => {
    const resume = next.current;
    if (!resume) return;
    next.current = null;
    setCheckpoint(null);
    resume();
  };
  const begin = async (s: Scenario, guided: boolean) => {
    if (active.current || Date.now() < retryAt) return;
    active.current = true;
    setBusy(true);
    setScenario(s);
    setError('');
    setReady(null);
    setCurrentStep(0);
    setCheckpoint(null);
    setRetryAt(0);
    setRemaining(0);
    setActs([]);
    setAudit(null);
    setHistoryError('');
    try {
      const result = await prepareScenario(s, setStage, guided ? pause : undefined);
      setReady(result);
      if (guided) {
        try {
          const ctx = await get<{ positionId: string }>('/demo/context');
          const [documents, history] = await Promise.all([
            get<{ acts: ActSummary[] }>('/acts'),
            get<{ verified: boolean }>('/positions/' + ctx.positionId + '/audit'),
          ]);
          setActs(documents.acts);
          setAudit(history.verified);
        } catch (e) {
          setHistoryError(
            e instanceof Error ? e.message : 'Não foi possível carregar os comprovantes.',
          );
        }
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        const seconds = Math.max(1, e.retryAfterSeconds ?? 60);
        setRetryAt(Date.now() + seconds * 1000);
        setRemaining(seconds);
      }
      setError(
        e instanceof Error
          ? e.message
          : 'Não foi possível continuar. Confira o processo atual antes de começar outro.',
      );
    } finally {
      next.current = null;
      setCheckpoint(null);
      setBusy(false);
      active.current = false;
    }
  };
  const guidedComplete = ready?.checkpoint === 'GUIDED_COMPLETE';
  return (
    <div className="jury-app">
      <header className="jury-header">
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <nav aria-label="Navegação da demonstração">
          <a href="/?view=verify">Verificar documento</a>
          <a href="/?view=pitch">Sobre o projeto</a>
        </nav>
        <span className="jury-badge">DEMONSTRAÇÃO · HACKLAB GLINA</span>
      </header>
      <main className="jury-main">
        {!busy && !ready && !error && (
          <>
            <section className="jury-hero">
              <div>
                <p className="eyebrow">DESAFIO 06 / CARTÓRIO DIGITAL</p>
                <h1>
                  O patrimônio continua.
                  <br />
                  <em>A confiança também.</em>
                </h1>
                <p className="jury-lead">
                  Quando alguém falece, como garantir que seus bens cheguem às pessoas certas? A
                  Perene registra vontades, verifica documentos e acompanha a sucessão com
                  segurança.
                </p>
                <div className="jury-meta">
                  <span>Sem cadastro</span>
                  <span>Dados 100% fictícios</span>
                  <span>Sem dinheiro real</span>
                </div>
                <a className="jury-cta" href="#experiencias">
                  Escolher uma demonstração <span aria-hidden="true">↓</span>
                </a>
              </div>
              <aside className="jury-overview">
                <p className="eyebrow">O QUE VOCÊ VAI TESTAR</p>
                {steps.map((s, i) => (
                  <div className="jury-overview-step" key={s}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    <strong>{s}</strong>
                  </div>
                ))}
                <small>
                  Você assume o papel de diferentes pessoas; nós cuidamos da troca de perfil e dos
                  passos repetitivos.
                </small>
              </aside>
            </section>
            <section id="experiencias" className="jury-experiences">
              <div className="jury-section-heading">
                <p className="eyebrow">EXPERIMENTE NA PRÁTICA</p>
                <h2>Escolha uma história para acompanhar</h2>
                <p>
                  Não precisa conhecer o sistema ou termos jurídicos. Cada etapa explica o que
                  aconteceu, quem decide e por que.
                </p>
              </div>
              <div className="jury-family-grid">
                {(['A', 'B'] as const).map((s) => (
                  <article className="jury-family" key={s}>
                    <div className="jury-family-top">
                      <span className="jury-avatar">{families[s].initials}</span>
                      <span className="jury-badge">{families[s].duration}</span>
                    </div>
                    <p className="eyebrow">{families[s].name}</p>
                    <h3>{families[s].title}</h3>
                    <p>{families[s].story}</p>
                    <p className="jury-family-detail">{families[s].detail}</p>
                    <button
                      className="primary"
                      disabled={remaining > 0}
                      onClick={() => void begin(s, true)}
                    >
                      Testar passo a passo <span aria-hidden="true">→</span>
                    </button>
                    <button
                      className="jury-text-button"
                      disabled={remaining > 0}
                      onClick={() => void begin(s, false)}
                    >
                      Preparar família {s === 'A' ? 'Almeida' : 'Duarte'}
                    </button>
                    <small>Atalho: pula os exemplos e abre o resultado no modo livre.</small>
                  </article>
                ))}
              </div>
            </section>
            <section className="jury-secondary">
              <article>
                <p className="eyebrow">TESTE RÁPIDO</p>
                <h3>Um documento pode ser adulterado?</h3>
                <p>
                  Compare o original com uma cópia alterada e descubra como a assinatura detecta a
                  mudança.
                </p>
                <a href="/?view=verify">Verificar documento →</a>
              </article>
              <article>
                <p className="eyebrow">EXPLORAÇÃO LIVRE</p>
                <h3>Prefere usar o sistema inteiro?</h3>
                <p>
                  Monte seu próprio registro, escolha os beneficiários e navegue pelos diferentes
                  papéis.
                </p>
                <a href="/?view=registry&fresh=1">Começar do zero →</a>
                <br />
                <a href="/?view=succession">Continuar sessão existente →</a>
              </article>
            </section>
          </>
        )}
        {(busy || ready || error) && (
          <div className="jury-run">
            <div className="jury-run-head">
              <p className="eyebrow">{families[scenario].name}</p>
              <h1>{families[scenario].title}</h1>
              <p>{families[scenario].story}</p>
            </div>
            <ol className="jury-progress" aria-label="Etapas da demonstração">
              {steps.map((s, i) => (
                <li
                  key={s}
                  className={
                    guidedComplete || currentStep > i + 1
                      ? 'done'
                      : currentStep === i + 1
                        ? 'current'
                        : ''
                  }
                >
                  <span>{guidedComplete || currentStep > i + 1 ? '✓' : i + 1}</span>
                  <b>{s}</b>
                </li>
              ))}
            </ol>
            {checkpoint && (
              <section
                ref={focus}
                tabIndex={-1}
                className="jury-checkpoint"
                aria-label="Etapa interativa"
              >
                <div className="jury-checkpoint-top">
                  <span className="jury-badge">ETAPA {checkpoint.step} DE 5</span>
                  <span className="jury-role">Você é: {checkpoint.role}</span>
                </div>
                <h2>{checkpoint.title}</h2>
                <p className="jury-lead">{checkpoint.description}</p>
                {checkpoint.rows && (
                  <dl className="jury-facts">
                    {checkpoint.rows.map((r) => (
                      <div key={r.label}>
                        <dt>{r.label}</dt>
                        <dd>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {checkpoint.docId && (
                  <DocumentPreview
                    key={checkpoint.docId}
                    id={checkpoint.docId}
                    onReady={setDocReady}
                  />
                )}
                {checkpoint.result && (
                  <div className={'jury-callout ' + (checkpoint.tone ?? '')}>
                    {checkpoint.result}
                  </div>
                )}
                <div className="jury-checkpoint-actions">
                  <button
                    className="primary"
                    disabled={!!checkpoint.docId && !docReady}
                    onClick={advance}
                  >
                    {checkpoint.action} <span aria-hidden="true">→</span>
                  </button>
                  <small>Esta ação registra uma operação real no simulador.</small>
                </div>
              </section>
            )}
            {busy && !checkpoint && !ready && (
              <section className="jury-checkpoint" role="status" aria-live="polite">
                <p className="eyebrow">PREPARANDO O PRÓXIMO PASSO</p>
                <h2>{stage || 'Preparando a família'}</h2>
                <progress aria-label="Preparação do cenário" />
                <p>
                  As ações automáticas são registradas no histórico. Nenhum patrimônio real é
                  movimentado.
                </p>
              </section>
            )}
            {error && (
              <section
                ref={focus}
                tabIndex={-1}
                className="jury-checkpoint jury-error"
                role="alert"
              >
                <p className="eyebrow">ATENÇÃO</p>
                <h2>Não foi possível continuar</h2>
                <p>{error}</p>
                {remaining > 0 && <p role="status">Nova tentativa disponível em {remaining} s.</p>}
                <p>
                  O que já foi registrado permanece na sessão. Você pode consultar o processo sem
                  repetir uma decisão que já foi gravada.
                </p>
                <div className="jury-checkpoint-actions">
                  <a className="jury-cta" href="/?view=succession">
                    Explorar estado atual
                  </a>
                  <button
                    disabled={remaining > 0 || busy}
                    onClick={() => {
                      setError('');
                      setReady(null);
                    }}
                  >
                    Voltar às histórias
                  </button>
                </div>
              </section>
            )}
            {ready && (
              <section ref={focus} tabIndex={-1} className="jury-checkpoint" aria-live="polite">
                <p className="eyebrow">
                  {guidedComplete ? 'DEMONSTRAÇÃO CONCLUÍDA' : 'CENÁRIO PREPARADO'}
                </p>
                <h2>
                  {guidedComplete ? 'Você acompanhou a sucessão' : families[ready.scenario].name}
                </h2>
                <p>{ready.prepared}</p>
                {guidedComplete ? (
                  <>
                    <div className="jury-callout success">
                      {audit === null
                        ? historyError
                          ? 'Consulta ao histórico indisponível. Abra o processo para conferir.'
                          : 'Conferindo histórico...'
                        : audit
                          ? 'Histórico verificado: os registros estão consistentes.'
                          : 'Não foi possível confirmar a integridade do histórico.'}
                    </div>
                    {historyError && <p role="alert">{historyError}</p>}
                    <h3>Documentos e comprovantes</h3>
                    <ActList acts={acts} />
                    <div className="jury-checkpoint-actions">
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => {
                          setReady(null);
                        }}
                      >
                        Escolher outra história
                      </button>
                      <a href="/?view=succession">Inspecionar processo completo →</a>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>O que testar agora</h3>
                    <ol>
                      {ready.scenario === 'A' ? (
                        <>
                          <li>Revise e autorize as propostas como autorizador financeiro.</li>
                          <li>Alterne para cada beneficiário e confirme o recebimento fictício.</li>
                        </>
                      ) : (
                        <>
                          <li>Compare a conta supervisionada de Lia com o impedimento de Theo.</li>
                          <li>Alterne para o titular e abra uma contestação.</li>
                        </>
                      )}
                    </ol>
                    <a
                      className="guide-link"
                      href={
                        '/?view=succession&section=' +
                        (ready.scenario === 'A' ? 'receiving' : 'review')
                      }
                    >
                      Abrir cenário preparado
                    </a>
                    <p>
                      <button className="jury-text-button" onClick={() => setReady(null)}>
                        Escolher outra história
                      </button>
                    </p>
                  </>
                )}
              </section>
            )}
            <details className="jury-exit">
              <summary>Sair da jornada</summary>
              <p>
                Ao sair, as operações já feitas permanecem no processo. A sequência guiada não é
                retomada automaticamente após fechar a página.
              </p>
              <a href="/?view=succession">Abrir processo no modo livre</a> ·{' '}
              <a href="/">Voltar ao início</a>
            </details>
          </div>
        )}
      </main>
      <footer className="jury-footer">
        <span>
          <b>perene.</b> · HackLab Glina / Desafio 06
        </span>
        <span>Simulador educacional, sem validade jurídica.</span>
        <nav>
          <a href="/?view=evidence">Evidências técnicas</a>
          <a href="/?view=pitch">Apresentação</a>
        </nav>
      </footer>
    </div>
  );
}
