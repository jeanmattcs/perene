import { Brand } from '../../components/Brand';
const chapters = [
  [
    '01 · O problema',
    'Uma vontade registrada não basta.',
    'Famílias precisam localizar instruções, comprovar direitos e resolver divergências antes de movimentar patrimônio.',
  ],
  [
    '02 · A solução',
    'Proteção antes do recebimento.',
    'O Perene integra planejamento, revisão preventiva, confirmações independentes, análise documental e autorização financeira.',
  ],
  [
    '03 · Demonstração',
    'Veja as proteções funcionando.',
    'Compare PDFs, identifique impedimentos futuros e confira uma cotação sem autorização. A experiência pode ser conduzida livremente.',
  ],
  [
    '04 · Proteções',
    'Cada decisão pode ser acompanhada.',
    'Regras determinísticas, revisão humana, segregação de responsabilidades, conciliação e histórico verificável.',
  ],
];
export default function PitchPage() {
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
      <main id="main-content" tabIndex={-1} className="product-main">
        <section className="product-explore-heading">
          <p className="eyebrow">APRESENTAÇÃO · DESAFIO DE CARTÓRIO</p>
          <h1>Continuidade patrimonial com decisões verificáveis.</h1>
          <p>Conheça o problema, a proposta e as proteções demonstráveis do Perene.</p>
          <div className="product-actions">
            <a className="product-primary" href="/?view=experiences">
              Experimentar as proteções
            </a>
            <a className="product-secondary" href="/?view=explore">
              Utilizar livremente
            </a>
          </div>
        </section>
        <section className="product-grid pitch-grid" aria-label="Apresentação">
          {chapters.map(([step, title, description]) => (
            <article key={step} className="product-tile">
              <p className="eyebrow">{step}</p>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </section>
        <section className="product-end">
          <div>
            <h2>Limites da demonstração</h2>
            <p>
              Protótipo com dados fictícios. Não comprova validade jurídica ou impacto em usuários
              reais; não movimenta patrimônio real.
            </p>
          </div>
        </section>
      </main>
      <footer className="jury-footer">Perene · demonstração educacional</footer>
    </div>
  );
}
