export default function PitchPage() {
  return (
    <>
      <header>
        <a className="brand" href="/?view=demo">
          perene<span>.</span>
        </a>
        <span className="demo">HackLab Glina · D-6</span>
      </header>
      <main className="guide pitch-deck">
        <section className="pitch-slide pitch-opening">
          <p className="eyebrow">01 / 05 · O desafio</p>
          <h1>O patrimônio continua. A confiança também.</h1>
          <p>
            Na sucessão internacional, a família precisa encontrar documentos, provar vínculos e
            compreender regras de diferentes jurisdições antes de receber uma posição.
          </p>
          <p className="pitch-tag">Perene · Cartório digital fictício</p>
        </section>
        <section className="pitch-slide">
          <p className="eyebrow">02 / 05 · A solução</p>
          <h2>Da vontade do titular à entrega responsável.</h2>
          <div className="pitch-steps">
            <div>
              <strong>01</strong>
              <h3>Registrar</h3>
              <p>Beneficiários, instruções versionadas e pessoas de confiança.</p>
            </div>
            <div>
              <strong>02</strong>
              <h3>Verificar</h3>
              <p>Convite privado, documentos sintéticos assinados e revisão humana.</p>
            </div>
            <div>
              <strong>03</strong>
              <h3>Decidir</h3>
              <p>Parecer explicável, quórum, contestação e autorização independente.</p>
            </div>
            <div>
              <strong>04</strong>
              <h3>Entregar</h3>
              <p>Portabilidade ou resgate simulados, com comprovante e auditoria.</p>
            </div>
          </div>
        </section>
        <section className="pitch-slide">
          <p className="eyebrow">03 / 05 · Dois cenários</p>
          <h2>Nem toda sucessão segue o mesmo caminho.</h2>
          <div className="pitch-steps">
            <div>
              <h3>Família Almeida</h3>
              <p>
                Clara mantém 14.400 cotas. Miguel pode resgatar USD 91.200 líquidos, após penalidade
                fictícia de USD 4.800.
              </p>
            </div>
            <div>
              <h3>Família Duarte</h3>
              <p>
                Lia exige representação supervisionada. Theo enfrenta impedimento jurisdicional. Uma
                contestação bloqueia as operações pendentes.
              </p>
            </div>
          </div>
          <p className="note">
            Aster, Meridian e Solaris são jurisdições fictícias. Valores e pessoas são
            demonstrativos.
          </p>
        </section>
        <section className="pitch-slide">
          <p className="eyebrow">04 / 05 · Confiança verificável</p>
          <h2>Não basta registrar. É preciso provar o que aconteceu.</h2>
          <div className="pitch-steps">
            <div>
              <h3>Integridade</h3>
              <p>ECDSA P-256, SHA-256, histórico versionado e verificação no navegador.</p>
            </div>
            <div>
              <h3>Controle</h3>
              <p>
                Revisão independente, segregação de perfis, transações atômicas e bloqueio de
                decisões obsoletas.
              </p>
            </div>
          </div>
          <p>
            O protótipo usa regras determinísticas, sem IA no runtime. Não substitui decisão
            jurídica, KYC ou custódia.
          </p>
        </section>
        <section className="pitch-slide">
          <p className="eyebrow">05 / 05 · Experimente</p>
          <h2>O objetivo: continuidade patrimonial com rastreabilidade.</h2>
          <p>
            Teste o original e o adulterado, compare as famílias, revise os pareceres e confira os
            atos. Nenhum cadastro, dado pessoal, carteira ou ativo real é necessário.
          </p>
          <div className="no-print">
            <a className="guide-link" href="/?view=demo">
              Abrir demonstração
            </a>
            <p>
              <a className="nav-link" href="/?view=verify">
                Verificar documento
              </a>{' '}
              ·{' '}
              <a className="nav-link" href="/?view=evidence">
                Evidências e limites
              </a>
            </p>
            <button onClick={() => window.print()}>Imprimir apresentação / salvar PDF</button>
          </div>
          <p className="note">
            Protótipo educacional. Validação humana e publicação externa ainda pendentes nesta
            entrega local.
          </p>
        </section>
      </main>
    </>
  );
}
