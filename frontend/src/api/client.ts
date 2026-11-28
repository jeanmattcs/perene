export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/v1' + path, { credentials: 'same-origin', ...init });
  if (!r.ok) {
    let message = 'Não foi possível concluir (' + r.status + ').';
    try {
      message = (await r.json()).message ?? message;
    } catch {}
    throw new ApiError(r.status, message);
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
