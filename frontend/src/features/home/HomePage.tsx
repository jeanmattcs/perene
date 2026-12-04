import { useDemoContext } from '../guide/useDemoContext';
import { Brand } from '../../components/Brand';
import { Icon, type IconName } from '../../components/icons';
const protections: [IconName, string, string][] = [
  ['pen', 'Vontade preservada', 'Sua família pode consultar a decisão vigente e as anteriores.'],
  ['users', 'Confirmações independentes', 'Uma declaração isolada não libera o patrimônio.'],
  [
    'scale',
    'Direitos entre fronteiras',
    'Regras de diferentes jurisdições são combinadas, inclusive para proteger menores.',
  ],
  ['wallet', 'Recebimento responsável', 'Revisões e autorizações antecedem a movimentação.'],
  ['verify', 'Decisões verificáveis', 'Documentos e fundamentos podem ser consultados.'],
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
          <a href="/?view=experiences">Experiências</a>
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
                <p className="eyebrow">CARTÓRIO DIGITAL · CONTINUIDADE PATRIMONIAL</p>
                <h1>
                  Sua vontade preservada.
                  <br />
                  <em>Sua família amparada.</em>
                </h1>
                <p>
                  Quando você não puder mais defender suas escolhas, sua família precisa saber o que
                  foi decidido. O Perene conecta sua vontade a uma sucessão segura, com regras de
                  diferentes países, decisões revisadas e documentos verificáveis.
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
                  ].map(([i, t, s], index) => (
                    <li key={t}>
                      <span className="product-flow-icon">
                        <Icon name={i as IconName} size={21} />
                      </span>
                      <div>
                        <strong>{t}</strong>
                        <small>{s}</small>
                      </div>
                      <span className="product-index" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
            <section id="propostas" className="product-section">
              <h2>Proteção em cada decisão.</h2>
              <div className="simple-benefits">
                {protections.map(([icon, t, s]) => (
                  <article key={t}>
                    <Icon name={icon} size={23} />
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
                  <strong className="regulatory-days">
                    7 <span>dias</span>
                  </strong>
                  <small>Documentação essencial</small>
                </article>
                <article>
                  <strong>Meridian</strong>
                  <strong className="regulatory-days">
                    15 <span>dias</span>
                  </strong>
                  <small>Residência e proteção de menores</small>
                </article>
                <article>
                  <strong>Solaris</strong>
                  <strong className="regulatory-days">
                    30 <span>dias</span>
                  </strong>
                  <small>Modalidades indisponíveis</small>
                </article>
              </div>
              <div className="regulatory-footer">
                <small>Políticas fictícias de demonstração, não legislação real.</small>
                <a className="product-secondary" href="/?view=jurisdictions">
                  Comparar regras entre países <Icon name="arrow" size={18} />
                </a>
              </div>
            </section>
            <section className="product-end">
              <div>
                <h2>Veja as proteções em ação.</h2>
                <p>
                  Teste um contato desatualizado, um documento alterado ou um recebimento sem
                  autorização, sem percorrer toda a jornada.
                </p>
              </div>
              <a className="product-secondary" href="/?view=experiences">
                Conhecer as proteções na prática <Icon name="arrow" size={18} />
              </a>
            </section>
          </>
        )}
      </main>
      <footer className="jury-footer">
        Perene · Protótipo educacional, sem validade jurídica.
      </footer>
    </div>
  );
}
