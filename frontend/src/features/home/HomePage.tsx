import { useDemoContext } from '../guide/useDemoContext';
import { Brand } from '../../components/Brand';
import { Icon, type IconName } from '../../components/icons';
const protections = [
  ['Vontade preservada', 'Sua família pode consultar a decisão vigente e as anteriores.'],
  ['Confirmações independentes', 'Uma declaração isolada não libera o patrimônio.'],
  [
    'Direitos entre fronteiras',
    'Regras de diferentes jurisdições são combinadas, inclusive para proteger menores.',
  ],
  ['Recebimento responsável', 'Revisões e autorizações antecedem a movimentação.'],
  ['Decisões verificáveis', 'Documentos e fundamentos podem ser consultados.'],
];
export default function HomePage({ explore = false }: { explore?: boolean }) {
  const session = useDemoContext(explore),
    active = session.status === 'active',
    family = session.context?.scenario === 'A' ? 'Almeida' : 'Duarte';
  const services: { icon: IconName; title: string; text: string; href: string }[] = [
    {
      icon: 'registry',
      title: 'Organizar meu patrimônio',
      text: 'Defina beneficiários e pessoas de confiança; consulte a preparação da família.',
      href: '/?view=registry',
    },
    {
      icon: 'process',
      title: 'Acompanhar uma sucessão',
      text: 'Documentos, decisões, recebimentos e histórico em um único processo.',
      href: session.status === 'none' ? '/?view=demo&mode=free' : '/?view=succession',
    },
    {
      icon: 'verify',
      title: 'Verificar um documento',
      text: 'Confira se um PDF corresponde ao registro original.',
      href: '/?view=verify',
    },
  ];
  return (
    <div className="jury-app product-page simple-entry">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header product-header">
        <Brand />
        <nav aria-label="Navegação do produto">
          <a href={explore ? '/' : '/#propostas'}>{explore ? 'Início' : 'A solução'}</a>
          <a href="/?view=verify">Verificar documento</a>
          <a href="/?view=pitch">Apresentação</a>
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="product-main">
        {explore ? (
          <>
            <section className="product-explore-heading">
              <h1>Como podemos ajudar?</h1>
              <p>Escolha o que deseja fazer. Nenhum dado real é necessário.</p>
              {active ? (
                <div className="journey-session">
                  <strong>Família {family} em andamento</strong>
                  <p>Continue de onde parou.</p>
                  <a
                    className="product-primary"
                    href={
                      session.context?.role === 'HOLDER' ? '/?view=registry' : '/?view=succession'
                    }
                  >
                    Continuar minha sessão
                  </a>{' '}
                  <a href="/?view=demo&mode=free">Escolher outra família</a>
                </div>
              ) : session.status === 'unavailable' ? (
                <p role="status">
                  Não foi possível consultar a sessão. Abra o serviço desejado para conferir seu
                  estado.
                </p>
              ) : null}
            </section>
            <section className="simple-services" aria-label="Funcionalidades">
              {services.map((s) => (
                <a className="simple-service" href={s.href} key={s.title}>
                  <Icon name={s.icon} size={28} />
                  <div>
                    <h2>{s.title}</h2>
                    <p>{s.text}</p>
                  </div>
                  <span aria-hidden="true">→</span>
                </a>
              ))}
            </section>
            <p className="product-note">
              <a href="/?view=experiences">Experimentar uma proteção específica</a>
            </p>
          </>
        ) : (
          <>
            <section className="product-hero simple-hero">
              <div className="product-hero-copy">
                <p className="eyebrow">CONTINUIDADE PATRIMONIAL</p>
                <h1>
                  Sua vontade preservada.
                  <br />
                  <em>Sua família amparada.</em>
                </h1>
                <p>
                  Quando você não puder mais defender suas escolhas, sua família precisará saber o
                  que foi decidido e como receber com segurança. O Perene conecta sua vontade a uma
                  sucessão com decisões revisadas e documentos verificáveis.
                </p>
                <div className="product-actions">
                  <a className="product-primary" href="/?view=demo">
                    Experimentar o Perene →
                  </a>
                  <a className="product-secondary" href="/?view=explore">
                    Utilizar livremente
                  </a>
                </div>
                <small>Protótipo com dados fictícios. Nenhum patrimônio real é movimentado.</small>
              </div>
              <div className="product-flow">
                <p className="eyebrow">UMA HISTÓRIA, QUATRO ETAPAS</p>
                <ol>
                  {[
                    ['registry', 'Planejar', 'Registrar a vontade'],
                    ['users', 'Comprovar', 'Confirmar o falecimento'],
                    ['process', 'Analisar', 'Proteger os direitos'],
                    ['wallet', 'Receber', 'Conferir e autorizar'],
                  ].map(([i, t, s]) => (
                    <li key={t}>
                      <span className="product-flow-icon">
                        <Icon name={i as IconName} size={21} />
                      </span>
                      <div>
                        <strong>{t}</strong>
                        <small>{s}</small>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
            <section id="propostas" className="product-section">
              <h2>Proteção em cada decisão.</h2>
              <div className="simple-benefits">
                {protections.map(([t, s]) => (
                  <article key={t}>
                    <h3>{t}</h3>
                    <p>{s}</p>
                  </article>
                ))}
              </div>
            </section>
            <section className="product-section regulatory-intro">
              <p className="eyebrow">CONTINUIDADE ALÉM DAS FRONTEIRAS</p>
              <h2>Diferentes países. Diferentes regras. A mesma responsabilidade.</h2>
              <p>
                O Perene combina as exigências de cada jurisdição fictícia, registra a versão
                vigente e exige nova avaliação quando as regras mudam.
              </p>
              <div className="regulatory-cards">
                <article>
                  <strong>Aster</strong>
                  <small>7 dias · documentação essencial</small>
                </article>
                <article>
                  <strong>Meridian</strong>
                  <small>15 dias · residência e proteção de menores</small>
                </article>
                <article>
                  <strong>Solaris</strong>
                  <small>30 dias · modalidades indisponíveis</small>
                </article>
              </div>
              <small>Políticas fictícias de demonstração, não legislação real.</small>
            </section>
            <p className="product-note">
              <a href="/?view=experiences">Conhecer as proteções na prática</a> ·{' '}
              <a href="/?view=jurisdictions">Comparar regras entre países</a>
            </p>
          </>
        )}
      </main>
      <footer className="jury-footer">
        Perene · Protótipo educacional, sem validade jurídica.
      </footer>
    </div>
  );
}
