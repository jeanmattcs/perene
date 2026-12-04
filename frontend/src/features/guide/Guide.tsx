import { useEffect, useRef, useState } from 'react';
import { ApiError, get } from '../../api/client';
import { useDemoContext } from './useDemoContext';
import { setGuidance } from './useGuidance';
import { Brand } from '../../components/Brand';

const families = [
  {
    id: 'A',
    name: 'Família Almeida',
    description:
      'Sucessão regular: dois beneficiários adultos. Explore as revisões independentes e as modalidades de recebimento.',
  },
  {
    id: 'B',
    name: 'Família Duarte',
    description:
      'Sucessão com restrições: conheça a proteção de menores, a representação e os impedimentos patrimoniais.',
  },
] as const;

export default function Guide() {
  const session = useDemoContext();
  const [busy, setBusy] = useState(false);
  const [pendingFamily, setPendingFamily] = useState<'A' | 'B' | null>(null);
  const confirmRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pendingFamily) confirmRef.current?.focus();
  }, [pendingFamily]);
  const [guided, setGuided] = useState(
    () => new URLSearchParams(location.search).get('mode') !== 'free',
  );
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
      // Only create the synthetic workspace. No instruction, case, review or settlement is automated.
      await get('/demo/sessions', { scenario });
      setGuidance(guided);
      location.assign('/?view=registry');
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
    <div className="jury-app demo-page">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header">
        <Brand />
        <nav aria-label="Navegação da demonstração">
          <a href="/">Conhecer o Perene</a>
          <a href="/?view=explore">Explorar serviços</a>
          <a href="/?view=verify">Verificar documento</a>
          <a href="/?view=succession">Acompanhar processo</a>
        </nav>
        <span className="jury-badge">Demonstração</span>
      </header>
      <main id="main-content" tabIndex={-1} className="jury-main">
        <section className="service-intro">
          <h1>Experimente a continuidade patrimonial</h1>
          <p className="jury-lead">
            Escolha uma família e descubra como o Perene protege a vontade, os direitos dos
            beneficiários e as decisões do processo.
          </p>
          <p className="service-disclaimer">
            Ambiente de demonstração. Nenhum documento, dado pessoal ou patrimônio real é
            necessário.
          </p>
        </section>
        {error && (
          <div role="alert" className="process-alert">
            <strong>Não foi possível iniciar</strong>
            <p>{error}</p>
            {remaining > 0 && <p>Nova tentativa disponível em {remaining} s.</p>}
            <a href="/?view=succession">Consultar sessão atual</a>
          </div>
        )}
        {busy && <p role="status">Criando a família fictícia…</p>}
        {session.status === 'active' && (
          <section className="journey-session">
            <strong>
              Família {session.context?.scenario === 'A' ? 'Almeida' : 'Duarte'} em andamento
            </strong>
            <p>Continue de onde parou ou escolha outra família.</p>
            <a
              className="product-secondary"
              href={session.context?.role === 'HOLDER' ? '/?view=registry' : '/?view=succession'}
            >
              Continuar sessão atual
            </a>
          </section>
        )}
        <section className="simple-family" aria-label="Escolher família">
          <div className="family-choice-grid">
            <article className="panel family-choice-card">
              <p className="eyebrow">CASO 01 · SUCESSÃO REGULAR</p>
              <h2>Conheça a família Almeida</h2>
              <p>
                Helena, de Aster, quer preservar seu patrimônio para Clara (Aster) e Miguel
                (Meridian). Acompanhe a portabilidade e o resgate após as verificações.
              </p>
              <div className="family-details">
                <span>2 beneficiários adultos</span>
                <span>Portabilidade e resgate</span>
              </div>
              <button
                className="primary"
                disabled={busy || remaining > 0 || session.status === 'loading' || !!pendingFamily}
                onClick={(e) => {
                  triggerRef.current = e.currentTarget;
                  if (session.status === 'none') void start('A', guided);
                  else setPendingFamily('A');
                }}
              >
                Explorar Almeida
              </button>
            </article>
            <article className="panel family-choice-card">
              <p className="eyebrow">CASO 02 · PROTEÇÃO EM SITUAÇÕES COMPLEXAS</p>
              <h2>{families[1].name}</h2>
              <p>
                Rafael, de Meridian, planeja para Lia (Meridian) e Theo (Solaris).{' '}
                {families[1].description}
              </p>
              <div className="family-details">
                <span>Representação supervisionada</span>
                <span>Impedimento jurisdicional</span>
              </div>
              <button
                className="primary"
                disabled={busy || remaining > 0 || session.status === 'loading' || !!pendingFamily}
                onClick={(e) => {
                  triggerRef.current = e.currentTarget;
                  if (session.status === 'none') void start('B', guided);
                  else setPendingFamily('B');
                }}
              >
                Explorar Duarte
              </button>
            </article>
          </div>
          <div className="family-options">
            <label className="check demo-guidance-choice">
              <input
                type="checkbox"
                checked={guided}
                onChange={(e) => setGuided(e.target.checked)}
                disabled={busy}
              />{' '}
              Mostrar dicas durante a demonstração
            </label>
            <a href="/?view=experiences">Experimentar proteções específicas</a>
          </div>
          {pendingFamily && (
            <section
              className="panel journey-session"
              role="group"
              ref={confirmRef}
              tabIndex={-1}
              aria-label="Confirmar troca de família"
            >
              <h3>Iniciar família {pendingFamily === 'A' ? 'Almeida' : 'Duarte'}?</h3>
              <p>
                Uma nova sessão substituirá a atual neste navegador. Não será possível continuar a
                sessão anterior por aqui.
              </p>
              <div className="product-actions">
                <button
                  className="product-primary"
                  disabled={busy}
                  onClick={() => {
                    const family = pendingFamily;
                    setPendingFamily(null);
                    void start(family, guided);
                  }}
                >
                  Iniciar nova família
                </button>
                <button
                  className="product-secondary"
                  disabled={busy}
                  onClick={() => {
                    setPendingFamily(null);
                    requestAnimationFrame(() => triggerRef.current?.focus());
                  }}
                >
                  Cancelar
                </button>
              </div>
            </section>
          )}
        </section>
      </main>
      <footer className="jury-footer">
        <span>Perene · Simulador educacional, sem validade jurídica.</span>
      </footer>
    </div>
  );
}
