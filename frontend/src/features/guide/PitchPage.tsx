import { useState } from 'react';
import { Brand } from '../../components/Brand';

const slides = [
  {
    eyebrow: '01 · A proposta',
    title: 'Sua vontade preservada. Sua família amparada.',
    lead: 'Cartório digital para continuidade patrimonial, mesmo quando beneficiários vivem em países diferentes.',
    points: [
      'HackLab Glina 2026 · D-6 — Cartório digital',
      'Planejamento, comprovação, análise e recebimento em um único processo.',
    ],
    link: ['Experimentar o Perene', '/?view=demo'],
  },
  {
    eyebrow: '02 · O problema',
    title: 'O patrimônio permanece. A capacidade de decidir pode não permanecer.',
    lead: 'Uma família pode desconhecer a existência de um ativo, encontrar documentos dispersos e precisar cumprir exigências distintas em cada país.',
    points: [
      'Contato desatualizado não deve significar perda de acesso ao patrimônio.',
      'Uma declaração isolada não deve permitir uma movimentação financeira.',
    ],
    link: ['Experimentar comunicação ao beneficiário', '/?view=experiences#contact'],
  },
  {
    eyebrow: '03 · A solução',
    title: 'Da vontade ao recebimento responsável.',
    lead: 'Preservar instruções versionadas, comunicar o evento, verificar identidade e provas, emitir pareceres e concluir somente as operações autorizadas.',
    points: [
      'Família Almeida: titular de Aster, beneficiários em Aster e Meridian; portabilidade e resgate.',
      'Família Duarte: titular de Meridian, beneficiários em Meridian e Solaris; menor, conta supervisionada e impedimento.',
    ],
    link: ['Escolher uma família', '/?view=demo'],
  },
  {
    eyebrow: '04 · Regras entre países',
    title: 'Cada jurisdição exige condições diferentes.',
    lead: 'O motor determinístico reúne provas necessárias, mantém as modalidades comuns, aplica o maior prazo e preserva as restrições de recebimento.',
    points: [
      'Aster: 7 dias; Meridian: 15 dias, residência e supervisão de menores; Solaris: modalidades vedadas no protótipo.',
      'Versões e vigências fundamentam o parecer. Mudanças no catálogo exigem revalidação de decisões pendentes.',
    ],
    link: ['Comparar regras e vigências', '/?view=jurisdictions'],
  },
  {
    eyebrow: '05 · Segurança',
    title: 'Nenhuma pessoa decide e libera sozinha.',
    lead: 'Duas confirmações independentes, revisão documental, parecer justificado, prazo de contestação e autorização vinculada à cotação antes da confirmação do recebimento.',
    points: [
      'Prova inválida, contestação ou autorização ausente impede o avanço.',
      'Identidade e destino supervisionado preservam os direitos do beneficiário, não do representante.',
    ],
    link: ['Testar uma proteção', '/?view=experiences'],
  },
  {
    eyebrow: '06 · Engenharia',
    title: 'Decisões verificáveis, operações consistentes.',
    lead: 'React e ASP.NET Core sobre PostgreSQL. Regras de domínio determinísticas, transações, controle de versão, segregação de responsabilidades e conciliação contábil.',
    points: [
      'Inteiros para valores e cotas; registros de operação e auditoria persistidos atomicamente.',
      'Atos estruturados assinados com ECDSA; PDFs comparados por SHA-256. Integridade não equivale a validade jurídica.',
    ],
    link: ['Verificar um documento', '/?view=verify'],
  },
  {
    eyebrow: '07 · Validação',
    title: 'Testamos tanto o recebimento quanto os impedimentos.',
    lead: 'Na versão pública anterior à ampliação da apresentação: 23 verificações de jornada, 3 de proteção e 5 de conclusão sucessória aprovadas.',
    points: [
      'Testes automatizados em navegador e API; sem certificação jurídica, auditoria integral de segurança ou validação com usuários reais.',
      'O protótipo é demonstrável sem instalar programas, registrar conta ou informar dados reais.',
    ],
    link: ['Testar a demonstração', '/?view=experiences'],
  },
  {
    eyebrow: '08 · Impacto e limites',
    title: 'Clareza para a família. Rastreabilidade para a instituição.',
    lead: 'Transformar regras previamente validadas em controles operacionais auditáveis, sem depender de interpretação automatizada por IA.',
    points: [
      'Protótipo fictício: nenhuma custódia, transferência real ou aplicação de legislação oficial.',
      'Próximos passos: validação jurídica e humana, regras regulatórias reais, governança de atualização e operação institucional.',
    ],
    link: ['Abrir o Perene', '/'],
  },
] as const;

export default function PitchPage() {
  const [index, setIndex] = useState(0);
  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, i)));
  };
  return (
    <div className="jury-app product-page pitch-deck">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <header className="jury-header product-header">
        <Brand />
        <nav aria-label="Navegação">
          <a href="/">Demonstração</a>
          <a href="/?view=experiences">Experiências</a>
        </nav>
      </header>
      <main id="main-content" className="product-main">
        <div className="pitch-controls no-print" aria-label="Controles dos slides">
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0}>
            Anterior
          </button>
          <span aria-live="polite">
            Slide {index + 1} de {slides.length}
          </span>
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === slides.length - 1}
          >
            Próximo
          </button>
          <button type="button" onClick={() => window.print()}>
            Imprimir slides
          </button>
        </div>
        <div className="pitch-pages">
          {slides.map((s, i) => (
            <section
              className="pitch-slide"
              key={s.eyebrow}
              data-active={index === i}
              aria-label={'Slide ' + (i + 1)}
            >
              <p className="eyebrow">{s.eyebrow}</p>
              <h1>{s.title}</h1>
              <p className="pitch-lead">{s.lead}</p>
              <div className="pitch-points">
                {s.points.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="pitch-foot">
                <a className="product-secondary" href={s.link[1]}>
                  {s.link[0]}
                </a>
                <small>PERENE · {String(i + 1).padStart(2, '0')} / 08</small>
              </div>
            </section>
          ))}
        </div>
        <nav className="pitch-index no-print" aria-label="Selecionar slide">
          {slides.map((s, i) => (
            <button
              key={s.eyebrow}
              type="button"
              aria-current={index === i ? 'step' : undefined}
              onClick={() => go(i)}
            >
              {s.eyebrow}
            </button>
          ))}
        </nav>
        <p className="product-note">
          Apresentação pública · Dados fictícios ·{' '}
          <a href="https://github.com/jeanmattcs/perene/tree/deploy/render-demo">Código-fonte</a>
        </p>
      </main>
      <footer className="jury-footer">Perene · protótipo educacional</footer>
    </div>
  );
}
