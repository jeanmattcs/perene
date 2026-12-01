import { useEffect, useState } from 'react';
import { ApiError, get } from '../../api/client';
import { setGuidance } from './useGuidance';

const families = [
  {
    id: 'A',
    name: 'Família Almeida',
    description:
      'Dois beneficiários adultos. Experimente a comunicação, a revisão dos documentos e as duas formas de recebimento.',
  },
  {
    id: 'B',
    name: 'Família Duarte',
    description:
      'Uma beneficiária menor e uma restrição de recebimento. Explore a representação, as regras e a contestação.',
  },
] as const;

export default function Guide() {
  const [busy, setBusy] = useState(false);
  const [guided, setGuided] = useState(true);
  const [error, setError] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const start = async (scenario: 'A' | 'B', guided: boolean) => {
    if (busy || Date.now() < retryAt) return;
    setBusy(true);
    setError('');
    try {
      // Cria a sessão sintética no backend. Não automatiza instrução, caso, revisão ou saída.
      await get('/demo/sessions', { scenario });
      setGuided(guided);
      // Navega para o registry (tela de registro patrimonial)
      window.location.assign('/?view=registry');
    } catch (e) {
      if (e instanceof ApiError && e.status === 429)
        setRetryAt(Date.now() + Math.max(1, e.retryAfterSeconds ?? 60) * 1000);
      setError(
        e instanceof Error
          ? e.message
          : 'Não foi possível iniciar. Consulte a sessão atual antes de tentar novamente.',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="process-app">
      <header className="process-header">
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <nav aria-label="Navegação principal">
          <a href="/?view=demo">Início e demonstrações</a>
          {/* O link de registry aparece após login */ }
        </nav>
        <GuideToggle enabled={guided} change={setGuided} />
      </header>
      <main className="process-main">
        {busy && (
          <div className="process-section text-center">
            <div className="spinner" style={{
              width: '40px', height: '40px', margin: '0 auto 16px',
              border: '3px solid var(--border-border)', borderRadius: '50%',
              borderTopColor: 'var(--accent)', animation: 'spin 1s ease-in-out infinite'
            }} />
            <p>Carregando demonstração...</p>
          </div>
        )}
        {!busy && error && (
          <div role="alert" className="process-alert">
            <strong>Erro</strong>
            <p>{error}</p>
          </div>
        )}
        {!busy && (
          <div className="guide">
            <header className="guide-hero">
              <p className="eyebrow">PERENE DEMONSTRAÇÃO</p>
              <h1>Cartório Digital</h1>
              <p>
                Escolha uma família para iniciar a simulação do cartório digital.
              </p>
              <a className="btn-primary" href="/?view=demo">
                Experimentar as jornadas
              </a>
            </header>
            <section className="panel">
              <h2>Seleção de Família</h2>
              <p>
                Cada família representa um cenário diferente de sucessão e recebimento.
              </p>
              <div className="guide-grid">
                {families.map((family) => (
                  <div key={family.id} className="panel">
                    <h3>{family.name}</h3>
                    <p>{family.description}</p>
                    <button
                      className="btn-primary"
                      onClick={() => start(family.id as 'A' | 'B', true)}
                    >
                      Iniciar {family.name}
                    </button>
                  </div>
                ))}
              </div>
            </section>
            <section className="guide-disclaimer">
              <p>
                Esta é uma demonstração educacional com dados fictícios. Nenhum dado ou
                patrimônio real é utilizado.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

/* Animação spinner */
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Guide toggle styles */
.guide-toggle {
  min-height: 44px;
  padding: 10px 16px;
  background: transparent;
  border: 1px var(--border);
  border-radius: 8px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}

.guide-toggle:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.guide-toggle[aria-pressed='true'] {
  color: var(--accent);
}