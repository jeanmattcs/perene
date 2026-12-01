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
    r = await fetch('/api/v1' + path, { credentials: 'same-origin', ...init });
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
