import { useDemoContext } from '../guide/useDemoContext';
import { Brand } from '../../components/Brand';
import { Icon, type IconName } from '../../components/icons';

const proposals: { icon: IconName; title: string; text: string; href: string; action: string }[] = [
  {
    icon: 'registry',
    title: 'Preserve sua vontade',
    text: 'Registre a distribuição do patrimônio. Novas versões preservam as decisões anteriores e a instrução fica protegida durante a sucessão.',
    href: '/?view=registry',
    action: 'Planejar patrimônio',
  },
  {
    icon: 'users',
    title: 'Evite decisões isoladas',
    text: 'Comprovação do falecimento, revisão humana e confirmações independentes antecedem o recebimento.',
    href: '/?view=demo',
    action: 'Experimentar a jornada completa',
  },
  {
    icon: 'process',
    title: 'Proteja os beneficiários',
    text: 'Antecipe restrições e necessidades de representação antes que a família precise lidar com elas.',
    href: '/?view=experiences#preflight',
    action: 'Experimentar revisão preventiva',
  },
  {
    icon: 'wallet',
    title: 'Receba com responsabilidade',
    text: 'Prazos de contestação, revisão e autorização financeira independente ajudam a evitar movimentações indevidas.',
    href: '/?view=experiences#quote',
    action: 'Experimentar autorização financeira',
  },
  {
    icon: 'verify',
    title: 'Verifique cada decisão',
    text: 'Identifique divergências em documentos registrados e consulte os fundamentos preservados no histórico.',
    href: '/?view=verify',
    action: 'Verificar documento',
  },
];
const services: { icon: IconName; title: string; text: string; href: string }[] = [
  {
    icon: 'registry',
    title: 'Planejamento patrimonial',
    text: 'Definir beneficiários e pessoas de confiança; consultar a revisão preventiva.',
    href: '/?view=registry',
  },
  {
    icon: 'process',
    title: 'Acompanhar sucessão',
    text: 'Entender o andamento e os próximos passos.',
    href: '/?view=succession',
  },
  {
    icon: 'file',
    title: 'Documentos e decisões',
    text: 'Consultar comprovantes e pareceres do processo ativo.',
    href: '/?view=succession&section=documents',
  },
  {
    icon: 'wallet',
    title: 'Recebimento',
    text: 'Consultar condições, escolhas e autorizações.',
    href: '/?view=succession&section=receiving',
  },
  {
    icon: 'verify',
    title: 'Verificar documento',
    text: 'Conferir um PDF ou experimentar os exemplos públicos, sem iniciar família.',
    href: '/?view=verify',
  },
  {
    icon: 'history',
    title: 'Dossiê e auditoria',
    text: 'Consultar o histórico e os fundamentos do processo ativo.',
    href: '/?view=succession&section=history',
  },
];
export default function HomePage({ explore = false }: { explore?: boolean }) {
  const session = useDemoContext(explore);
  const active = session.status === 'active';
  const family = session.context?.scenario === 'A' ? 'Almeida' : 'Duarte';
  const destinations: Record<string, string> = {
    '/?view=succession&section=documents': '/?view=experiences#document',
    '/?view=succession&section=receiving': '/?view=experiences#quote',
    '/?view=succession&section=history': '/?view=demo&mode=free',
    '/?view=succession': '/?view=demo&mode=free',
  };
  return (
    <div className="jury-app product-page">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header product-header">
        <Brand />
        <nav aria-label="Navegação do produto">
          <a href="/#propostas">A solução</a>
          <a href="/?view=explore">Utilizar</a>
          <a href="/?view=experiences">Experiências</a>
        </nav>
        <span className="jury-badge">Protótipo</span>
      </header>
      <main id="main-content" tabIndex={-1} className="product-main">
        {explore ? (
          <>
            <section className="product-explore-heading">
              <p className="eyebrow">CENTRAL DE SERVIÇOS</p>
              <h1>O que você deseja fazer?</h1>
              <p>
                Explore o Perene no seu ritmo. As ações de um processo usam a sessão ativa e
                respeitam as permissões de cada perfil.
              </p>
              <div className="journey-session">
                {active ? (
                  <>
                    <strong>Família {family} em andamento</strong>
                    <p>Continue a sessão atual sem perder o que já fez.</p>
                    <div className="product-actions">
                      <a
                        className="product-primary"
                        href={
                          session.context?.role === 'HOLDER'
                            ? '/?view=registry'
                            : '/?view=succession'
                        }
                      >
                        Continuar minha sessão
                      </a>
                      <a className="product-secondary" href="/?view=demo&mode=free">
                        Escolher outra família
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <strong>
                      {session.status === 'loading'
                        ? 'Consultando sessão…'
                        : session.status === 'unavailable'
                          ? 'Não foi possível consultar a sessão'
                          : 'Comece com uma família fictícia'}
                    </strong>
                    <p>
                      {session.status === 'none'
                        ? 'Escolha uma família para conduzir o processo ou experimente uma proteção já preparada.'
                        : 'Você pode consultar o processo atual ou escolher uma família.'}
                    </p>
                    <a className="product-secondary" href="/?view=demo&mode=free">
                      Escolher família
                    </a>
                  </>
                )}
              </div>
            </section>
            <a className="product-secondary" href="/?view=experiences">
              Experimentar proteções específicas
            </a>
            <section aria-label="Funcionalidades" className="product-grid services-grid">
              {services.map((s) => (
                <a
                  className="product-tile"
                  key={s.title}
                  href={
                    !active && session.status === 'none' ? (destinations[s.href] ?? s.href) : s.href
                  }
                >
                  <Icon name={s.icon} size={25} />
                  <h2>{s.title}</h2>
                  <p>{s.text}</p>
                  <span className="product-tile-link">
                    {!active && session.status === 'none' && destinations[s.href]
                      ? s.href.includes('documents') || s.href.includes('receiving')
                        ? 'Experimentar cenário'
                        : 'Escolher família'
                      : 'Abrir serviço'}{' '}
                    <span aria-hidden="true">→</span>
                  </span>
                </a>
              ))}
            </section>
            <p className="product-note">
              A verificação pública não exige sessão. Para operações patrimoniais, escolha uma
              família fictícia quando solicitado. Nenhum dado real é necessário.
            </p>
          </>
        ) : (
          <>
            <section className="product-hero">
              <div className="product-hero-copy">
                <p className="eyebrow">CONTINUIDADE PATRIMONIAL</p>
                <h1>
                  Sua vontade preservada.
                  <br />
                  <em>Sua família amparada.</em>
                </h1>
                <p>
                  Planeje a continuidade do seu patrimônio e acompanhe uma sucessão com decisões
                  fundamentadas, proteções independentes e documentos verificáveis.
                </p>
                <div className="product-actions">
                  <a className="product-primary" href="/?view=explore">
                    Explorar o Perene <span aria-hidden="true">→</span>
                  </a>
                  <a className="product-secondary" href="/?view=demo">
                    Jornada guiada
                  </a>
                </div>
                <small>Ambiente demonstrativo · Nenhum patrimônio real é movimentado.</small>
              </div>
              <div className="product-flow">
                <p className="eyebrow">PROTEÇÃO EM CADA DECISÃO</p>
                <ol>
                  {[
                    ['registry', 'Planejar', 'Vontade e beneficiários'],
                    ['users', 'Comprovar', 'Documentos e confirmações'],
                    ['process', 'Analisar', 'Direitos e impedimentos'],
                    ['wallet', 'Receber', 'Revisão e autorização independente'],
                  ].map(([icon, title, desc], i) => (
                    <li key={title}>
                      <span className="product-flow-icon">
                        <Icon name={icon as IconName} size={21} />
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <small>{desc}</small>
                      </div>
                      <span className="product-index">0{i + 1}</span>
                    </li>
                  ))}
                </ol>
                <a href="/?view=verify">Experimente a verificação documental →</a>
              </div>
            </section>
            <section id="propostas" className="product-section">
              <p className="eyebrow">NOSSA PROPOSTA</p>
              <h2>Proteções que fazem diferença</h2>
              <p>
                Da decisão do titular ao recebimento, cada etapa responde a um risco concreto da
                sucessão.
              </p>
              <div className="product-grid">
                {proposals.map((s) => (
                  <a className="product-tile" key={s.title} href={s.href}>
                    <Icon name={s.icon} size={24} />
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                    <span className="product-tile-link">{s.action} →</span>
                  </a>
                ))}
              </div>
            </section>
            <section className="product-end">
              <div>
                <p className="eyebrow">EXPERIMENTE A SOLUÇÃO</p>
                <h2>Entenda o processo por dentro.</h2>
                <p>Explore livremente ou escolha uma jornada completa com dados fictícios.</p>
              </div>
              <div className="product-actions">
                <a className="product-primary" href="/?view=explore">
                  Utilizar o sistema
                </a>
                <a className="product-secondary" href="/?view=experiences">
                  Experiências específicas
                </a>
              </div>
            </section>
          </>
        )}
      </main>
      <footer className="jury-footer">
        <span>Perene · Protótipo educacional, sem validade jurídica.</span>
        <a href="/?view=pitch">Apresentação do projeto</a>
      </footer>
    </div>
  );
}
