import { useEffect, useState } from 'react';
import { Brand } from '../../components/Brand';
import { Icon } from '../../components/icons';
import { api } from '../../api/client';
import { labels } from '../succession/labels';
import { jurisdictionName } from './jurisdictions';
type Decision = {
  outcome: string;
  contestDays: number;
  requiredDestination: string;
  missingEvidence: string[];
  allowedActions: string[];
  policyRefs: string[];
};
type Comparison = {
  beforeDate: string;
  afterDate: string;
  authorizesSettlement: boolean;
  examples: { name: string; jurisdiction: string; decision: Decision }[];
  before: Decision;
  after: Decision;
};
function Result({ decision: d }: { decision: Decision }) {
  return (
    <>
      <p className="decision-state" data-outcome={d.outcome}>
        <Icon
          name={d.outcome === 'ELIGIBLE' ? 'check' : d.outcome === 'DENIED' ? 'lock' : 'alert'}
          size={18}
        />
        {labels[d.outcome] ?? d.outcome}
      </p>
      <dl className="decision-facts">
        <div>
          <dt>Prazo de contestação</dt>
          <dd>{d.contestDays} dias</dd>
        </div>
        <div>
          <dt>Destino</dt>
          <dd>{labels[d.requiredDestination] ?? d.requiredDestination}</dd>
        </div>
      </dl>
      {d.missingEvidence.length > 0 && (
        <p className="decision-missing">
          Faltam: {d.missingEvidence.map((x) => labels[x] ?? x).join(', ')}.
        </p>
      )}
      <p>
        Modalidades: {d.allowedActions.map((x) => labels[x] ?? x).join(' e ') || 'Nenhuma liberada'}
      </p>
      <details>
        <summary>Fundamentos e versões</summary>
        <p>{d.policyRefs.join(' · ')}</p>
      </details>
    </>
  );
}
export default function JurisdictionPage() {
  const [data, setData] = useState<Comparison | null>(null),
    [error, setError] = useState(''),
    [next, setNext] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    api<Comparison>('/demo/jurisdictions', { signal: abort.signal })
      .then(setData)
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, []);
  return (
    <div className="jury-app product-page">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header product-header">
        <Brand />
        <nav aria-label="Navegação">
          <a href="/">A solução</a>
          <a href="/?view=experiences">Experiências</a>
        </nav>
      </header>
      <main className="product-main" id="main-content" tabIndex={-1}>
        <section className="product-explore-heading">
          <p className="eyebrow">CONTINUIDADE ENTRE FRONTEIRAS</p>
          <h1>Uma mesma vontade. Direitos e condições diferentes.</h1>
          <p>
            Resultados calculados pelo mesmo motor de regras utilizado no processo sucessório. A
            estrutura está em Aster. Todos os países, documentos e regras são fictícios.
          </p>
        </section>
        {error ? (
          <p role="alert">{error}</p>
        ) : !data ? (
          <p role="status">Consultando o motor jurisdicional…</p>
        ) : (
          <>
            <section className="product-grid decision-grid" aria-label="Pareceres comparados">
              {data.examples.map((e) => (
                <article className="product-tile" key={e.name}>
                  <p className="eyebrow">{jurisdictionName(e.jurisdiction)}</p>
                  <h2>{e.name}</h2>
                  <Result decision={e.decision} />
                </article>
              ))}
            </section>
            <section className="panel regulatory-change">
              <p className="eyebrow">MUDANÇA REGULATÓRIA · EXEMPLO HIPOTÉTICO</p>
              <h2>O que muda quando uma política entra em vigor?</h2>
              <p>
                Miguel, adulto em Meridian, tem documentos fictícios aprovados. Compare a regra
                original com uma versão hipotética que amplia o prazo e retira o resgate.
              </p>
              <div className="product-actions">
                <button
                  className={!next ? 'product-primary' : 'product-secondary'}
                  aria-pressed={!next}
                  onClick={() => setNext(false)}
                >
                  Política original · 2026
                </button>
                <button
                  className={next ? 'product-primary' : 'product-secondary'}
                  aria-pressed={next}
                  onClick={() => setNext(true)}
                >
                  Nova política · 2027
                </button>
              </div>
              <div className="regulatory-result" aria-live="polite">
                <p className="eyebrow">
                  Avaliação em{' '}
                  {(next ? data.afterDate : data.beforeDate).split('-').reverse().join('/')}
                </p>
                <Result decision={next ? data.after : data.before} />
                {next && (
                  <p>
                    <strong>
                      Uma decisão pendente baseada na versão anterior precisa ser reavaliada.
                    </strong>{' '}
                    O histórico não é apagado.
                  </p>
                )}
              </div>
              <small>
                A comparação executa o motor em memória, sem publicar a política hipotética, sem
                alterar outras sessões e sem autorizar qualquer recebimento.
              </small>
            </section>
          </>
        )}
        <a className="product-secondary" href="/?view=demo">
          Experimentar uma sucessão completa
        </a>
      </main>
      <footer className="jury-footer">
        Perene · Protótipo educacional, sem validade jurídica.
      </footer>
    </div>
  );
}
