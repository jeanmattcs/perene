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
    <div className="process-app">
      <header className="process-header">
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <nav aria-label="Navegação da demonstração">
          <a href="/?view=verify">Verificar documento</a>
          <a href="/?view=succession">Acompanhar processo</a>
        </nav>
        <span className="jury-badge">Demonstração</span>
      </header>
      <main className="jury-main">
        <section className="service-intro">
          <h1>Planeje hoje. Proteja quem você ama.</h1>
          <p className="jury-lead">
            A Perene ajuda famílias a registrar sua vontade e acompanhar a transmissão do patrimônio
            com segurança.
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
                    disabled={busy || remaining > 0}
                    onClick={() => void start(f.id, guided)}
                  >
                    Começar
                  </button>
                </div>
              </article>
            ))}
          </div>
          <p className="service-caption">
            Você pode ligar ou desligar as dicas a qualquer momento. Começar outra família cria uma
            nova sessão fictícia.
          </p>
        </section>
        <section className="service-group">
          <h2>Outros serviços</h2>
          <div className="service-list">
            <a className="service-destination" href="/?view=registry">
              <div>
                <strong>Registro patrimonial</strong>
                <p>Consulte ou registre a vontade do titular.</p>
              </div>
              <span aria-hidden="true">›</span>
            </a>
            <a className="service-destination" href="/?view=succession">
              <div>
                <strong>Acompanhar meu processo</strong>
                <p>Continue a sessão atual.</p>
              </div>
              <span aria-hidden="true">›</span>
            </a>
            <a className="service-destination" href="/?view=verify">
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
        <a href="/?view=evidence">Evidências técnicas</a>
      </footer>
    </div>
  );
}
