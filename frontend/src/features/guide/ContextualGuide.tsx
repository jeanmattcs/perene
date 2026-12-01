import React from 'react';
import { useGuidance, GuideToggle, setGuidance } from './useGuidance';

export default function ContextualGuide({
  ctx,
  view,
  section,
  open,
  chooseRole,
}: {
  ctx: any;
  view: any;
  section: any;
  open: any;
  chooseRole: any;
}) {
  const [guided, setGuided] = useGuidance();

  return (
    <section className="contextual-guide">
      <div className="service-caption">Orientação Contextual</div>
      <h2>Como prosseguir</h2>
      <p>Esta etapa apresenta orientações baseadas no papel atual e no estado do processo.</p>

      <div>
        <GuideToggle enabled={guided} change={setGuidance} />

        {guided && <p>Orientação ativa - dicas serão mostradas durante o processo</p>}
        <p>
          {(ctx?.enabled ?? false)
            ? 'Orientação ativa - dicas serão mostradas durante o processo'
            : 'Orientação desativada'}
        </p>
      </div>
      <button className="btn-primary" onClick={chooseRole}>
        Escolher Personagem
      </button>
    </section>
  );
}
