import { useEffect, useRef, useState } from 'react';
import { ApiError, get } from '../../api/client';
import { useDemoContext } from './useDemoContext';
import { setGuidance } from './useGuidance';
import { Brand } from '../../components/Brand';
import { Icon, type IconName } from '../../components/icons';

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
        <section className="service-group">
          <h2>Escolha uma família fictícia</h2>
          <p>
            Comece pelo registro da vontade. Depois, experimente como cada pessoa acompanha o
            processo.
          </p>
          <label className="check demo-guidance-choice">
            <input
              type="checkbox"
              checked={guided}
              onChange={(e) => setGuided(e.target.checked)}
              disabled={busy}
            />{' '}
            Mostrar dicas durante a demonstração
          </label>
          <div className="service-list">
            {families.map((f) => (
              <article className="service-row" key={f.id}>
                <div className="service-row-body">
                  <h3>{f.name}</h3>
                  <p>{f.description}</p>
                </div>
                <div className="service-row-actions">
                  <button
                    className="primary"
                    disabled={
                      busy || remaining > 0 || session.status === 'loading' || !!pendingFamily
                    }
                    onClick={(e) => {
                      triggerRef.current = e.currentTarget;
                      if (session.status === 'none') void start(f.id, guided);
                      else setPendingFamily(f.id);
                    }}
                  >
                    {f.id === 'A' ? 'Explorar Almeida' : 'Explorar Duarte'}
                  </button>
                </div>
              </article>
            ))}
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
          <p className="service-caption">
            Você pode ligar ou desligar as dicas a qualquer momento. Começar outra família cria uma
            nova sessão fictícia.
          </p>
        </section>
        <section className="service-group">
          <h2>Explore uma proteção específica</h2>
          <p>Abra uma situação preparada sem percorrer toda a família.</p>
          <a className="product-secondary" href="/?view=experiences">
            Ver catálogo de experiências
          </a>
        </section>
        <section className="service-group">
          <h2>Como funciona</h2>
          <ol className="how-steps">
            {(
              [
                [
                  'pen',
                  'Registre a vontade',
                  'O titular define beneficiários e pessoas de confiança.',
                ],
                [
                  'users',
                  'Confirme o evento',
                  'Documentos revisados e confirmações independentes.',
                ],
                [
                  'wallet',
                  'Receba com proteção',
                  'Regras, prazos e autorizações antes de qualquer saída.',
                ],
              ] as [IconName, string, string][]
            ).map(([icon, title, text]) => (
              <li key={title}>
                <span className="how-icon">
                  <Icon name={icon} size={22} />
                </span>
                <strong>{title}</strong>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="service-group">
          <h2>Outros serviços</h2>
          <div className="service-list">
            <a className="service-destination" href="/?view=registry">
              <Icon name="registry" size={22} className="dest-icon" />
              <div>
                <strong>Registro patrimonial</strong>
                <p>Consulte ou registre a vontade do titular.</p>
              </div>
              <span aria-hidden="true">›</span>
            </a>
            <a className="service-destination" href="/?view=succession">
              <Icon name="process" size={22} className="dest-icon" />
              <div>
                <strong>Acompanhar meu processo</strong>
                <p>Continue a sessão atual.</p>
              </div>
              <span aria-hidden="true">›</span>
            </a>
            <a className="service-destination" href="/?view=verify">
              <Icon name="verify" size={22} className="dest-icon" />
              <div>
                <strong>Verificar um documento</strong>
                <p>Selecione um PDF e confira se corresponde ao original registrado.</p>
              </div>
              <span aria-hidden="true">›</span>
            </a>
          </div>
        </section>
      </main>
      <footer className="jury-footer">
        <span>Perene · Simulador educacional, sem validade jurídica.</span>
      </footer>
    </div>
  );
}
