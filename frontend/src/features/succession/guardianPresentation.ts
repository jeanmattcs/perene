// Narrative metadata for the six predefined fictional characters only.
// Existing sessions and replacement guardians retain their recorded names.
const relationships: Record<string, string> = {
  'Roberto Almeida': 'Irmão de Helena',
  'Mariana Costa': 'Amiga de Helena',
  'Ricardo Ferreira': 'Advogado de confiança de Helena',
  'Beatriz Duarte': 'Irmã de Rafael',
  'André Martins': 'Amigo de Rafael',
  'Sofia Ribeiro': 'Advogada de confiança de Rafael',
};
export const guardianRelationship = (name: string) =>
  relationships[name] ?? 'Pessoa indicada para confirmar o evento';
export const guardianDecisionLabel = (decision?: string | null) =>
  decision === 'CONFIRM'
    ? 'Confirmou'
    : decision === 'CONTEST'
      ? 'Contestou nesta revisão'
      : 'Sem resposta nesta revisão';
