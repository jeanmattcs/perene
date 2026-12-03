const recovery: Record<string, string> = {
  SESSION_REQUIRED: 'Sua demonstração não está ativa. Volte ao início e escolha uma família.',
  RATE_LIMITED:
    'Muitas ações em pouco tempo. Aguarde o limite se renovar antes de tentar novamente.',
  FORBIDDEN: 'Esta ação exige um perfil autorizado. Confira o responsável indicado para a etapa.',
  CSRF_DENIED: 'O perfil da sessão mudou. Atualize a página para carregar o estado atual.',
  ORIGIN_DENIED: 'Abra a demonstração no endereço original para continuar.',
  NOT_FOUND:
    'Este registro não está disponível para o perfil atual. Confira o processo ou volte à demonstração.',
  INVALID_FIXTURE:
    'O documento tem inconsistências. Apresente uma versão correta e solicite uma nova revisão.',
  INVALID_REASON: 'Selecione um motivo de revisão que corresponda à decisão.',
  INVITATION_INVALID:
    'Para proteger o acesso aos dados, este convite expirou ou já foi utilizado. Peça outro ao operador.',
  ALREADY_CLAIMED: 'O beneficiário já confirmou o convite. Continue pela documentação.',
  CASE_CLOSED:
    'Este processo já está encerrado. Consulte o histórico ou experimente outra família.',
  CASE_REVOKED: 'O registro foi revogado. As movimentações pendentes estão bloqueadas.',
  ALREADY_DISPUTED:
    'Já existe uma contestação aberta. Consulte o processo antes de repetir a ação.',
  NO_DISPUTE: 'Não existe uma contestação pendente para resolver.',
  NO_WINDOW: 'Ainda não há um prazo aberto. O operador precisa iniciar o prazo de contestação.',
  CLOCK_LIMIT: 'O relógio fictício atingiu o limite permitido nesta demonstração.',
  INTERNAL_ERROR:
    'Não foi possível concluir a solicitação. Consulte o estado atual antes de repetir uma ação.',
  SERVICE_UNAVAILABLE:
    'O serviço está temporariamente indisponível. Tente consultar o processo novamente.',
  INVALID_REQUEST:
    'Não foi possível interpretar os dados enviados. Confira os campos e tente novamente.',
};

export function friendlyError(
  status: number,
  code: string | undefined,
  message: unknown,
  seconds?: number,
) {
  if (status === 429)
    return seconds === undefined
      ? recovery.RATE_LIMITED
      : 'Muitas ações em pouco tempo. Aguarde ' +
          Math.max(1, seconds) +
          ' s para tentar novamente.';
  if (status >= 500) return recovery[code ?? ''] ?? recovery.INTERNAL_ERROR;
  if (code && recovery[code]) return recovery[code];
  if (
    typeof message === 'string' &&
    message.trim() &&
    !/^[A-Z_0-9]+$/.test(message) &&
    !/[{}<>]/.test(message)
  )
    return message;
  if (status === 409)
    return 'O processo mudou desde a última consulta. Atualize o estado antes de repetir a ação.';
  if (status === 422 || status === 400)
    return 'Alguma informação não atende às regras. Confira os campos e a etapa atual.';
  return 'Não foi possível concluir. Confira o processo e tente novamente.';
}
