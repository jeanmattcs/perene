export const jurisdictionName = (code?: string | null) =>
  (({ AST: 'Aster', MER: 'Meridian', SOL: 'Solaris' }) as Record<string, string>)[code ?? ''] ??
  code ??
  'Não informada';
