import React from 'react';
import { Brand } from '../../components/Brand';

const controls = [
  ['Registro versionado', 'Altere o plano e compare as versões, sem reescrever o histórico.'],
  [
    'Revisão humana',
    'Um comprovante incompleto impede o avanço. A revisão documental não autoriza uma saída.',
  ],
  [
    'Autorização financeira',
    'Uma segunda pessoa autoriza a cotação; o beneficiário confirma a execução.',
  ],
  [
    'Proteção patrimonial',
    'Contestação, prazo e jurisdição podem bloquear a saída. Menores não recebem diretamente.',
  ],
  ['Auditoria', 'Confira ações, atores, horários e consistência da referência local.'],
];

export default function EvidencePage() {
  return (
    <>
      <header className="public-header">
        <Brand href="/?view=demo" />
        <span className="demo">Evidências de engenharia · dados fictícios</span>
      </header>
      <main className="guide">
        <section className="guide-hero">
          <p className="eyebrow">EVIDÊNCIAS E LIMITES</p>
          <h1>Decisões que podem ser verificadas.</h1>
          <p>
            A Perene separa a revisão humana, as regras determinísticas e a execução financeira
            simulada. Confira o que foi testado e reproduza os cenários.
          </p>
          <a className="guide-link" href="/?view=demo">
            Experimentar as jornadas
          </a>
        </section>
        <section className="panel">
          <h2>Última regressão integral do núcleo</h2>
          <p>
            28 de novembro de 2026 · Cartório V1 · testes automatizados locais, não auditoria
            independente.
          </p>
          <dl className="evidence-metrics">
            <div>
              <dt>Domínio</dt>
              <dd>36/36</dd>
            </div>
            <div>
              <dt>Suítes HTTP</dt>
              <dd>41/41</dd>
            </div>
            <div>
              <dt>Pareceres reconstruídos</dt>
              <dd>20/20</dd>
            </div>
            <div>
              <dt>Novos testes de navegador</dt>
              <dd>2/2</dd>
            </div>
          </dl>
          <small>
            Contagens de grupos testados, não porcentagem de cobertura. A infraestrutura foi testada
            separadamente.
          </small>
        </section>
        <section className="panel">
          <h2>O que você pode verificar</h2>
          {controls.map(([title, description]) => (
            <div className="history" key={title}>
              <strong>{title}</strong>
              <p>{description}</p>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Desempenho observado</h2>
          <p>
            Laboratório HTTPS local · Cartório V1 · três fases de 21 segundos, 336 operações medidas
            sem falhas.
          </p>
          <dl className="evidence-metrics">
            <div>
              <dt>10 sessões: p95 leitura</dt>
              <dd>46,99 ms</dd>
            </div>
            <div>
              <dt>10 sessões: p95 escrita</dt>
              <dd>69,08 ms</dd>
            </div>
          </dl>
          <small>
            Amostra curta, não capacidade máxima nem latência de produção. Backup e restauração
            testados em banco separado.
          </small>
        </section>
        <section className="panel">
          <h2>Limites declarados</h2>
          <p>
            Não há movimentação real, validação jurídica, identidade institucional real ou IA no
            produto. A integração blockchain foi testada em EVM local, não na Sepolia pública.
            Mercado secundário ainda não implementado. Não há resultado de piloto humano registrado
            neste relatório.
          </p>
          <p>
            A prova de integridade não atesta a veracidade de um documento. Os papéis e o relógio
            são simulados.
          </p>
        </section>
      </main>
      <footer>Perene · demonstração de continuidade patrimonial.</footer>
    </>
  );
}
