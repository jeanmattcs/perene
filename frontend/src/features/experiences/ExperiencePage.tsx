import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/client';
import { Brand } from '../../components/Brand';
import { Icon, type IconName } from '../../components/icons';
import { setGuidance } from '../guide/useGuidance';
import { prepareExperience, type Experience } from './prepareExperience';

const entries: {
  id: Experience | 'pdf' | 'jurisdictions';
  icon: IconName;
  title: string;
  purpose: string;
  action: string;
  ready: string;
}[] = [
  {
    id: 'jurisdictions',
    icon: 'registry',
    title: 'Regras entre países',
    purpose:
      'Compare decisões reais do motor fictício e veja como uma nova política altera o prazo e as modalidades permitidas.',
    action: 'Comparar jurisdições',
    ready: 'Sem criar sessão · comparação isolada',
  },
  {
    id: 'contact',
    icon: 'users',
    title: 'Encontrar um beneficiário',
    purpose:
      'Uma pessoa desconhece o patrimônio e seu contato principal está desatualizado. Experimente o canal alternativo.',
    action: 'Consultar tentativa de contato',
    ready: 'Contato principal frustrado · convite ainda não enviado',
  },
  {
    id: 'pdf',
    icon: 'verify',
    title: 'Documento modificado',
    purpose:
      'Descubra por que um arquivo alterado não deve ser confundido com o registro original.',
    action: 'Comparar PDFs',
    ready: 'Acesso público · sem nova sessão',
  },
  {
    id: 'preflight',
    icon: 'registry',
    title: 'Antecipar dificuldades',
    purpose:
      'Identifique restrições e necessidades de representação antes da abertura da sucessão.',
    action: 'Consultar revisão preventiva',
    ready: 'Instrução fictícia registrada',
  },
  {
    id: 'document',
    icon: 'file',
    title: 'Revisar uma prova inválida',
    purpose:
      'Observe por que uma prova adulterada não pode fundamentar a aprovação do falecimento.',
    action: 'Revisar documento',
    ready: 'Sucessão aberta · prova adulterada pendente',
  },
  {
    id: 'contest',
    icon: 'process',
    title: 'Contestar a sucessão',
    purpose:
      'Veja como uma divergência impede movimentações pendentes e como a instituição pode analisá-la.',
    action: 'Consultar bloqueio',
    ready: 'Contestação fictícia aberta',
  },
  {
    id: 'quote',
    icon: 'wallet',
    title: 'Autorização independente',
    purpose: 'Confira a proposta de resgate e experimente a separação entre autorizar e receber.',
    action: 'Analisar cotação',
    ready: 'Cotação emitida · sem autorização financeira',
  },
  {
    id: 'supervised',
    icon: 'users',
    title: 'Proteger um beneficiário menor',
    purpose:
      'Confira como o destino supervisionado protege o patrimônio de quem precisa de representação.',
    action: 'Consultar cotação supervisionada',
    ready: 'Representação revisada · sem autorização financeira',
  },
];
export default function ExperiencePage() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (entries.some((e) => e.id === id))
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  }, []);
  const [selected, setSelected] = useState<Experience | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const entry = entries.find((e) => e.id === selected);
  const confirmation = useRef<HTMLElement>(null);
  const previousTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (selected) confirmation.current?.focus();
  }, [selected]);
  async function start() {
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    try {
      const target = await prepareExperience(selected, setProgress);
      setGuidance(false);
      location.assign(target);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível preparar a experiência. Confira a sessão atual.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="jury-app product-page">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header product-header">
        <Brand />
        <nav aria-label="Navegação">
          <a href="/">A solução</a>
          <a href="/?view=explore">Utilizar</a>
          <a href="/?view=demo">Jornadas completas</a>
        </nav>
        <span className="jury-badge">Demonstração</span>
      </header>
      <main id="main-content" tabIndex={-1} className="product-main">
        <section className="product-explore-heading">
          <p className="eyebrow">EXPERIÊNCIAS DO PERENE</p>
          <h1>Experimente cada proteção.</h1>
          <p>
            Escolha uma situação para entender o que o sistema permite, impede e por quê. Não é
            necessário percorrer a sucessão inteira.
          </p>
          <p className="product-note">
            Dados exclusivamente fictícios. Os preparativos usam as operações existentes do
            simulador; nenhuma movimentação é executada automaticamente.
          </p>
        </section>
        <section className="product-grid" aria-label="Experiências disponíveis">
          {entries.map((e) => (
            <article className="product-tile experience-tile" id={e.id} key={e.id}>
              <Icon name={e.icon} size={25} />
              <h2>{e.title}</h2>
              <p>{e.purpose}</p>
              <small>{e.ready}</small>
              {e.id === 'pdf' || e.id === 'jurisdictions' ? (
                <a
                  className="product-secondary"
                  href={e.id === 'pdf' ? '/?view=verify' : '/?view=jurisdictions'}
                >
                  {e.action}
                </a>
              ) : (
                <button
                  className="product-secondary"
                  disabled={busy || !!error}
                  onClick={(event) => {
                    previousTrigger.current = event.currentTarget;
                    setSelected(e.id as Experience);
                  }}
                >
                  {e.action}
                </button>
              )}
            </article>
          ))}
        </section>
        {entry && (
          <section
            className="panel experience-confirm"
            aria-labelledby="experience-confirm-title"
            ref={confirmation}
            tabIndex={-1}
          >
            <h2 id="experience-confirm-title">Preparar: {entry.title}</h2>
            <p>
              Uma nova família fictícia será criada e substituirá qualquer sessão ativa neste
              navegador. As etapas anteriores serão simuladas pelos perfis correspondentes. Você
              poderá continuar manualmente a partir do ponto indicado.
            </p>
            {busy && (
              <p role="status" aria-live="polite">
                {progress}…
              </p>
            )}
            {error && (
              <div role="alert">
                <p>{error}</p>
                <p>
                  Uma sessão parcial pode ter sido criada. Consulte seu estado antes de tentar
                  novamente.
                </p>
                <a href="/?view=succession">Consultar sessão atual</a>
              </div>
            )}
            <div className="product-actions">
              <button
                className="product-primary"
                disabled={busy || !!error}
                onClick={() => void start()}
              >
                Criar cenário fictício
              </button>
              <button
                className="product-secondary"
                disabled={busy}
                onClick={() => {
                  setSelected(null);
                  setError('');
                }}
              >
                Cancelar
              </button>
            </div>
          </section>
        )}
        <section className="product-end">
          <div>
            <h2>Quer conduzir todo o processo?</h2>
            <p>Use as famílias completas, com orientação opcional.</p>
          </div>
          <a href="/?view=demo" className="product-secondary">
            Abrir jornadas completas
          </a>
        </section>
      </main>
      <footer className="jury-footer">
        <span>Perene · protótipo educacional, sem validade jurídica.</span>
      </footer>
    </div>
  );
}
