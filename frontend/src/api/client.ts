import { friendlyError } from './errors';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api/v1' + path, { credentials: 'include', ...init });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new Error(
      'Não conseguimos conectar à Perene. Confira sua conexão e consulte o estado atual antes de repetir uma ação.',
    );
  }
  if (!r.ok) {
    let message = 'Não foi possível concluir (' + r.status + ').';
    let code: string | undefined;
    try {
      const data = await r.json();
      message = data.message ?? message;
      code = data.code;
    } catch {}
    const header = r.headers.get('Retry-After');
    const seconds = header !== null && /^\d+$/.test(header) ? Number(header) : undefined;
    throw new ApiError(r.status, friendlyError(r.status, code, message, seconds), code, seconds);
  }
  return r.json() as Promise<T>;
}

export function get<T>(
  path: string,
  body?: unknown,
  csrf?: string,
  signal?: AbortSignal,
): Promise<T> {
  return api<T>(
    path,
    body === undefined
      ? { signal }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Perene-CSRF': csrf ?? '' },
          body: JSON.stringify(body),
          signal,
        },
  );
}

export function friendlyError(
  status: number,
  code: string | undefined,
  message: unknown,
  retryAfterSeconds?: number,
) {
  const recovery: Record<string, string> = {
    SESSION_REQUIRED: 'Sua demonstração não está ativa. Volte ao início e escolha uma família.',
    RATE_LIMITED:
      'Muitas ações em pouco tempo. Aguarde o limite se renovar antes de tentar novamente.',
    FORBIDDEN: 'Este personagem não pode fazer essa ação. Confira o papel indicado na etapa.',
    CSRF_DENIED: 'O perfil da sessão mudou. Atualize a página para carregar o estado atual.',
    ORIGIN_DENIED: 'Abra a demonstração no endereço original para continuar.',
    NOT_FOUND:
      'Este registro não está disponível para o perfil atual. Confira o processo ou volte à demonstração.',
    INVALID_FIXTURE:
      'O documento tem inconsistências. Apresente uma versão correta e solicite uma nova revisão.',
    INVALID_REASON: 'Selecione um motivo de revisão que corresponda à decisão.',
    INVITATION_INVALID: 'O convite expirou ou já foi utilizado. Peça um novo convite ao operador.',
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
    INVALID_STATE:
      'O estado do processo mudou. Atualize a página para carregar o estado atual antes de repetir a ação.',
  };
  return recovery[code as keyof typeof recovery] ?? message;
}
