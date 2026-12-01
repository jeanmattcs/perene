import type { Context, View } from './types';
import { labels } from './labels';

export type Section = 'overview' | 'people' | 'documents' | 'review' | 'receiving' | 'history';
export type NextAction = {
  title: string;
  detail: string;
  section?: Section;
  label?: string;
  tone: 'neutral' | 'success' | 'warning';
};
export const sections: { id: Section; label: string; description: string }[] = [
  { id: 'overview', label: 'Visão geral', description: 'Situação e próximos passos' },
  { id: 'people', label: 'Pessoas', description: 'Convites, vínculos e confirmações' },
  { id: 'documents', label: 'Documentos', description: 'Enviar e conferir comprovantes' },
  { id: 'review', label: 'Análise do caso', description: 'Decisões e regras de proteção' },
  { id: 'receiving', label: 'Recebimento', description: 'Escolha, autorização e resultado' },
  { id: 'history', label: 'Histórico', description: 'Dossiê e comprovantes' },
];

export function nextAction(ctx: Context, view: View): NextAction {
  const own = view.claims?.[0];
  const ownEvidence = (view.evidence ?? []).filter((e) => e.current && e.claimId === own?.id);
  const ownOpinion = view.opinions?.find((o) => o.current && o.claimId === own?.id);
  const ownRow = view.settlement?.claims.find((r) => r.claimId === own?.id);
  const terminal = view.state === 'SETTLED' || view.state === 'REVOKED';
  if (
    view.state === 'SETTLED' ||
    (own?.state === 'SETTLED' && ['BENEFICIARY', 'REPRESENTATIVE'].includes(ctx.role))
  )
    return {
      title: 'Processo finalizado',
      detail: 'Não são mais necessárias ações. Consulte o histórico e os documentos emitidos.',
      section: 'history',
      label: 'history',
      tone: 'success',
    };
  if (view.state === 'REVOKED')
    return {
      title: 'Processo revogado',
      detail: 'Este processo foi encerrado. Consulte o histórico para mais detalhes.',
      section: 'history',
      label: 'history',
      tone: 'warning',
    };
  // Próximas ações baseadas no perfil e estado
  if (own?.state === 'INVITED') {
    return {
      title: 'Confirmar identidade',
      detail: 'Envie um comprovante para confirmar a identidade do beneficiário.',
      section: 'people',
      label: 'people',
      tone: 'neutral',
    };
  }
  if (ctx.role === 'OPERATOR' || ctx.role === 'ADVISOR') {
    return {
      title: 'Comunicar evento',
      detail: 'Registre o evento de óbito para iniciar o processo de sucessão.',
      section: 'people',
      label: 'people',
      tone: 'neutral',
    };
  }
  if (own?.state === 'VERIFIED') {
    return {
      title: 'Revisar documentos',
      detail: 'Verifique os comprovantes enviados e confirme a elegibilidade.',
      section: 'review',
      label: 'review',
      tone: 'neutral',
    };
  }
  return {
    title: 'Visão geral',
    detail: 'Situação atual do processo e próximos passos.',
    section: 'overview',
    label: 'overview',
    tone: 'neutral',
  };
}

export const SectionsNavigator = ({
  ctx,
  view,
  onSectionChange,
}: {
  ctx: Context;
  view: View;
  onSectionChange: (section: Section) => void;
}) => {
  return (
    <nav aria-label="Seções do processo">
      {sections
        .filter((s) => view.caseId || s.id === 'overview' || s.id === 'people')
        .map((s) => (
          <button key={s.id} onClick={() => onSectionChange(s.id)}>
            <span>{s.label}</span>
            <small>{s.description}</small>
          </button>
        ))}
    </nav>
  );
};

export default function ProcessOverviewDefault({
  ctx,
  view,
  open,
  name,
}: {
  ctx: import('./types').Context;
  view: import('./types').View;
  open: (section: Section) => void;
  name: (id: string) => string;
}) {
  return (
    <div className="process-section">
      <h2>Visão geral</h2>
      <p>Situação do processo: {view.state}</p>
      <p>Claims: {view.claims?.length ?? 0}</p>
    </div>
  );
}
