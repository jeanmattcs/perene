import React, { useEffect, useState } from 'react';
import { prepareScenario, type Scenario } from './prepareScenario';
import { ApiError } from '../../api/client';
export default function Guide() {
  const [busy, setBusy] = useState(false),
    [stage, setStage] = useState(''),
    [error, setError] = useState(''),
    [ready, setReady] = useState<Awaited<ReturnType<typeof prepareScenario>> | null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const begin = async (s: Scenario) => {
    if (busy || Date.now() < retryAt) return;
    setBusy(true);
    setError('');
    setRetryAt(0);
    setRemaining(0);
    setReady(null);
    try {
      setReady(await prepareScenario(s, setStage));
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        const seconds = e.retryAfterSeconds ?? 60;
        setRetryAt(Date.now() + Math.max(1, seconds) * 1000);
        setRemaining(Math.max(1, seconds));
        setError(
          'O servidor limitou temporariamente novas solicitações. Sua sessão anterior, se existir, foi preservada.',
        );
      } else {
        setError(e instanceof Error ? e.message : 'Não foi possível preparar o cenário.');
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <header>
        <a className="brand" href="/">
          perene<span>.</span>
        </a>
        <span className="demo">Experiência guiada · dados fictícios</span>
      </header>
      <main className="guide">
        <section className="guide-hero">
          <p className="eyebrow">CONTINUIDADE PATRIMONIAL</p>
          <h1>
            O patrimônio continua.
            <br />A confiança também.
          </h1>
          <p>
            Da intenção do titular à entrega segura aos beneficiários: a Perene organiza documentos,
            coordena pessoas e aplica regras de diferentes jurisdições, sem substituir a decisão
            humana.
          </p>
          <div className="guide-meta">
            <span>Sem cadastro</span>
            <span>Sem dados reais</span>
            <span>Sem carteira digital</span>
          </div>
        </section>
        <section aria-label="Escolha uma experiência" className="guide-grid">
          <article className="panel">
            <p className="eyebrow">01 · PLANEJAMENTO</p>
            <h2>Prepare seu patrimônio</h2>
            <p>
              Registre beneficiários, distribua cotas, escolha pessoas de confiança e veja o que
              merece atenção antes de um evento.
            </p>
            <a className="guide-link" href="/?view=registry&amp;fresh=1">
              Começar do zero
            </a>
          </article>
          <article className="panel">
            <p className="eyebrow">02 · FAMÍLIA ALMEIDA</p>
            <h2>Entregue com segurança</h2>
            <p>
              Clara mantém as cotas. Miguel escolhe o resgate. Experimente a autorização
              independente das duas cotações, sem transferir dinheiro real.
            </p>
            <button
              className="primary"
              disabled={busy || remaining > 0}
              onClick={() => void begin('A')}
            >
              Preparar família Almeida
            </button>
          </article>
          <article className="panel">
            <p className="eyebrow">03 · FAMÍLIA DUARTE</p>
            <h2>Proteja quem precisa</h2>
            <p>
              Lia precisa de representação supervisionada. Theo encontra uma restrição
              jurisdicional. Compare as decisões e explore uma contestação.
            </p>
            <button
              className="primary"
              disabled={busy || remaining > 0}
              onClick={() => void begin('B')}
            >
              Preparar família Duarte
            </button>
          </article>
        </section>
        <p className="guide-disclaimer">
          Os cenários preparados são gerados pelas mesmas operações do sistema, usando apenas
          documentos e personagens fictícios. Não há aprovações jurídicas reais. A preparação não
          executa nenhuma saída patrimonial. O histórico permanece auditável.
        </p>
        {busy && (
          <section className="panel" role="status" aria-live="polite">
            <h2>Preparando o cenário</h2>
            <p>{stage}…</p>
            <progress aria-label="Preparação do cenário" />
            <small>As etapas são registradas na trilha da família.</small>
          </section>
        )}
        {error && (
          <section className="panel" role="alert">
            <h2>Preparação interrompida</h2>
            <p>{error}</p>
            {remaining > 0 && <p role="status">Nova tentativa disponível em {remaining} s.</p>}
            <p>
              As operações já registradas não foram ocultadas. Se houver uma sessão válida, você
              pode examinar o estado atual.
            </p>
            <a className="guide-link" href="/?view=succession">
              Explorar estado atual
            </a>
          </section>
        )}
        {ready && (
          <section className="panel" aria-live="polite">
            <p className="eyebrow">CENÁRIO PREPARADO</p>
            <h2>Família {ready.scenario === 'A' ? 'Almeida' : 'Duarte'}</h2>
            <p>{ready.prepared}</p>
            <h3>Experimente agora</h3>
            {ready.scenario === 'A' ? (
              <ol>
                <li>Como autorizador financeiro, revise e autorize a cotação exata.</li>
                <li>Alterne para Clara ou Miguel e confirme a operação correspondente.</li>
                <li>Compare os comprovantes e a penalidade do resgate.</li>
              </ol>
            ) : (
              <ol>
                <li>Compare o parecer supervisionado de Lia com a negação de Theo.</li>
                <li>Alterne para o titular e abra uma contestação.</li>
                <li>Verifique que as operações pendentes permanecem bloqueadas.</li>
              </ol>
            )}
            <a className="guide-link" href="/?view=succession">
              Abrir cenário preparado
            </a>
          </section>
        )}
        <section className="guide-bottom">
          <h2>O que a Perene faz — e o que não faz</h2>
          <p>
            O sistema registra, organiza, aplica regras fictícias, verifica condições objetivas e
            executa movimentações simuladas autorizadas. A autenticidade documental, a interpretação
            jurídica e a aprovação institucional continuam dependendo de profissionais responsáveis.
            A prova criptográfica local não certifica a veracidade jurídica dos documentos.
          </p>
          <a className="nav-link" href="/?view=registry">
            Explorar o sistema sem roteiro
          </a>
          <p>
            <a className="nav-link" href="/?view=verify">
              Verificar um documento original e adulterado
            </a>
          </p>
          <p>
            <a className="nav-link" href="/?view=evidence">
              Consultar evidências e limites
            </a>
          </p>
          <p>
            <a className="nav-link" href="/?view=pitch">
              Ver apresentação do projeto
            </a>
          </p>
        </section>
      </main>
      <footer>Perene · demonstração de continuidade patrimonial. Nenhum dado ou ativo real.</footer>
    </>
  );
}
